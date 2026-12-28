import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import { fileURLToPath } from 'node:url'
import express from 'express'
import cors from 'cors'
import multer from 'multer'
import {
  listDevices,
  getDevice,
  upsertDevice,
  deleteDevice,
  bumpDeviceReload,
  resetDeviceToDefault,
  batchUpdateDevices,
  touchDevice,
  hasAdminPassword,
  setAdminPassword,
  verifyAdminPassword,
  getSettings,
  updateSettings,
} from './store.mjs'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const ROOT_DIR = path.resolve(__dirname, '..')
const UPLOADS_DIR = path.join(ROOT_DIR, 'uploads')
const DIST_DIR = path.join(ROOT_DIR, 'dist')
const PORT = Number(process.env.PORT) || 3700

const PKG_JSON = JSON.parse(fs.readFileSync(path.join(ROOT_DIR, 'package.json'), 'utf-8'))
const APP_VERSION = String(PKG_JSON.version || '1.0.0')
const UPDATE_GITHUB_REPO = String(process.env.UPDATE_GITHUB_REPO || '').trim()
const UPDATE_MANIFEST_URL = String(process.env.UPDATE_MANIFEST_URL || '').trim()

function compareSemver(a, b) {
  const pa = String(a || '').replace(/^v/i, '').split('.').map((n) => Number.parseInt(n, 10) || 0)
  const pb = String(b || '').replace(/^v/i, '').split('.').map((n) => Number.parseInt(n, 10) || 0)
  const len = Math.max(pa.length, pb.length, 3)
  for (let i = 0; i < len; i++) {
    const na = pa[i] || 0
    const nb = pb[i] || 0
    if (na > nb) return 1
    if (na < nb) return -1
  }
  return 0
}

if (!fs.existsSync(UPLOADS_DIR)) {
  fs.mkdirSync(UPLOADS_DIR, { recursive: true })
}

const app = express()
app.use(cors())
app.use(express.json({ limit: '5mb' }))

/** 后台管理员密码鉴权（首次初始化设置密码，后续可通过特定路由修改） */
const ADMIN_TOKEN_TTL_MS = 24 * 60 * 60 * 1000
const adminTokens = new Map()

function issueAdminToken() {
  const token = crypto.randomBytes(24).toString('hex')
  adminTokens.set(token, { expiresAt: Date.now() + ADMIN_TOKEN_TTL_MS })
  return token
}

function extractToken(req) {
  const auth = String(req.headers.authorization || '')
  if (auth.startsWith('Bearer ')) {
    return auth.slice(7).trim()
  }
  return ''
}

function isValidAdminToken(token) {
  if (!token) return false
  const entry = adminTokens.get(token)
  if (!entry) return false
  if (entry.expiresAt <= Date.now()) {
    adminTokens.delete(token)
    return false
  }
  return true
}

function requireAdmin(req, res, next) {
  if (!isValidAdminToken(extractToken(req))) {
    return res.status(401).json({ message: '未登录或登录已过期，请输入管理密码' })
  }
  next()
}

app.get('/api/auth/check', (req, res) => {
  const initialized = hasAdminPassword()
  res.json({
    initialized,
    authenticated: initialized && isValidAdminToken(extractToken(req)),
  })
})

app.post('/api/auth/setup', (req, res) => {
  if (hasAdminPassword()) {
    return res.status(409).json({ message: '管理员密码已初始化，请直接登录或前往密码修改页' })
  }
  try {
    const password = String(req.body?.password || '').trim()
    setAdminPassword(password)
    const token = issueAdminToken()
    res.json({ token })
  } catch (err) {
    res.status(400).json({ message: err.message || '设置密码失败' })
  }
})

app.post('/api/auth/login', (req, res) => {
  if (!hasAdminPassword()) {
    return res.status(400).json({ message: '尚未设置初始管理员密码，请先初始化' })
  }
  const password = String(req.body?.password || '')
  if (!verifyAdminPassword(password)) {
    return res.status(401).json({ message: '密码错误' })
  }
  const token = issueAdminToken()
  res.json({ token })
})

app.post('/api/auth/change-password', (req, res) => {
  if (!hasAdminPassword()) {
    return res.status(400).json({ message: '尚未初始化管理员密码，请先在后台设置初始密码' })
  }
  const oldPassword = String(req.body?.oldPassword || '')
  const newPassword = String(req.body?.newPassword || '').trim()
  if (!verifyAdminPassword(oldPassword)) {
    return res.status(401).json({ message: '原密码错误' })
  }
  if (newPassword.length < 4) {
    return res.status(400).json({ message: '新密码长度不能少于 4 位' })
  }
  if (newPassword === oldPassword) {
    return res.status(400).json({ message: '新密码不能与原密码相同' })
  }
  try {
    setAdminPassword(newPassword)
    adminTokens.clear()
    const token = issueAdminToken()
    res.json({ ok: true, token })
  } catch (err) {
    res.status(400).json({ message: err.message || '修改密码失败' })
  }
})

app.post('/api/auth/logout', (req, res) => {
  const token = extractToken(req)
  if (token) adminTokens.delete(token)
  res.json({ ok: true })
})

/** SSE 客户端注册表：code -> Set<Response> */
const sseClients = new Map()

function pushToDevice(code, device) {
  const set = sseClients.get(code)
  if (!set || set.size === 0) return
  const payload = `event: config\ndata: ${JSON.stringify(device)}\n\n`
  for (const res of set) {
    try {
      res.write(payload)
    } catch {
      set.delete(res)
    }
  }
}

/** 静态素材托管 */
app.use('/uploads', express.static(UPLOADS_DIR, { maxAge: '7d' }))

/** 本地图片/视频上传 */
const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, UPLOADS_DIR),
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase() || '.bin'
    const name = `${Date.now()}-${crypto.randomBytes(4).toString('hex')}${ext}`
    cb(null, name)
  },
})

const upload = multer({
  storage,
  limits: {
    fileSize: 100 * 1024 * 1024, // 100MB
    files: 1,
    fields: 10,
    parts: 20,
    fieldArrayIndexLimit: 10,
  },
})

app.post('/api/upload', requireAdmin, upload.single('file'), (req, res) => {
  if (!req.file) {
    return res.status(400).json({ message: '未收到上传文件' })
  }
  res.json({
    url: `/uploads/${req.file.filename}`,
    filename: req.file.originalname,
    size: req.file.size,
  })
})

/** 版本信息与检查更新 */
app.get('/api/system/check-update', requireAdmin, async (_req, res) => {
  const base = {
    currentVersion: APP_VERSION,
    latestVersion: APP_VERSION,
    hasUpdate: false,
    configured: Boolean(UPDATE_MANIFEST_URL || UPDATE_GITHUB_REPO),
    releaseUrl: '',
    changelog: '',
    publishedAt: '',
    error: '',
  }

  if (!base.configured) {
    return res.json(base)
  }

  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 6000)

  try {
    if (UPDATE_MANIFEST_URL) {
      const resp = await fetch(UPDATE_MANIFEST_URL, {
        headers: { Accept: 'application/json', 'User-Agent': `ScreenCast/${APP_VERSION}` },
        signal: controller.signal,
      })
      if (!resp.ok) throw new Error(`更新源响应异常 (${resp.status})`)
      const data = await resp.json()
      const latest = String(data.version || '').replace(/^v/i, '') || APP_VERSION
      return res.json({
        ...base,
        latestVersion: latest,
        hasUpdate: compareSemver(latest, APP_VERSION) > 0,
        releaseUrl: String(data.url || data.releaseUrl || ''),
        changelog: String(data.changelog || data.notes || ''),
        publishedAt: String(data.publishedAt || ''),
      })
    }

    const apiUrl = `https://api.github.com/repos/${UPDATE_GITHUB_REPO}/releases/latest`
    const resp = await fetch(apiUrl, {
      headers: {
        Accept: 'application/vnd.github+json',
        'User-Agent': `ScreenCast/${APP_VERSION}`,
      },
      signal: controller.signal,
    })
    if (!resp.ok) throw new Error(`GitHub Releases 请求失败 (${resp.status})`)
    const data = await resp.json()
    const latest = String(data.tag_name || data.name || '').replace(/^v/i, '') || APP_VERSION
    return res.json({
      ...base,
      latestVersion: latest,
      hasUpdate: compareSemver(latest, APP_VERSION) > 0,
      releaseUrl: String(data.html_url || ''),
      changelog: String(data.body || ''),
      publishedAt: String(data.published_at || ''),
    })
  } catch (err) {
    return res.json({
      ...base,
      error: err?.name === 'AbortError' ? '连接更新源超时（内网离线环境可忽略）' : err?.message || '检查更新失败',
    })
  } finally {
    clearTimeout(timer)
  }
})

/** 系统设置（自定义待机页 Logo） */
app.get('/api/settings', (_req, res) => {
  res.json({ settings: getSettings() })
})

app.put('/api/settings', requireAdmin, (req, res) => {
  const settings = updateSettings(req.body || {})
  // 实时推送给所有已连接的终端，让待机页立即更新 Logo
  for (const device of listDevices()) {
    pushToDevice(device.code, device)
  }
  res.json({ settings })
})

/** 设备列表 */
app.get('/api/devices', (_req, res) => {
  res.json({ devices: listDevices() })
})

/** 新增设备 */
app.post('/api/devices', requireAdmin, (req, res) => {
  try {
    const device = upsertDevice(req.body?.code, req.body, { rejectDuplicate: true })
    pushToDevice(device.code, device)
    res.json({ device })
  } catch (err) {
    res.status(err.status || 400).json({ message: err.message || '保存失败' })
  }
})

/** 批量操作（群控播放列表 / 恢复默认 / 插播 / 撤下插播 / 跑马灯 / 远程刷新） */
app.post('/api/devices/batch', requireAdmin, (req, res) => {
  const { codes = [], action, items, overrideItem, overrideExpireAt, marqueeText } = req.body || {}
  if (!Array.isArray(codes) || codes.length === 0) {
    return res.status(400).json({ message: '请至少选择一台设备' })
  }
  const updated = batchUpdateDevices(codes, {
    action,
    items,
    overrideItem,
    overrideExpireAt,
    marqueeText,
  })
  for (const d of updated) {
    pushToDevice(d.code, d)
  }
  res.json({ count: updated.length, devices: updated })
})

/** 获取单台设备配置（不再自动登记新设备） */
app.get('/api/devices/:code', (req, res) => {
  const device = getDevice(req.params.code, { autoRegister: false })
  if (!device) {
    return res.status(404).json({ message: '设备不存在' })
  }
  if (req.query.autoRegister === '1' || req.query.heartbeat === '1') {
    touchDevice(device.code)
  }
  res.json({ device: getDevice(device.code) })
})

/** 更新设备配置并实时推送 */
app.put('/api/devices/:code', requireAdmin, (req, res) => {
  try {
    const device = upsertDevice(req.params.code, req.body)
    pushToDevice(device.code, device)
    res.json({ device })
  } catch (err) {
    res.status(400).json({ message: err.message || '更新失败' })
  }
})

/** 删除设备 */
app.delete('/api/devices/:code', requireAdmin, (req, res) => {
  const ok = deleteDevice(req.params.code)
  if (!ok) return res.status(404).json({ message: '设备不存在' })
  res.json({ ok: true })
})

/** 远程强制刷新设备页面 */
app.post('/api/devices/:code/reload', requireAdmin, (req, res) => {
  const device = bumpDeviceReload(req.params.code)
  if (!device) return res.status(404).json({ message: '设备不存在' })
  pushToDevice(device.code, device)
  res.json({ device })
})

/** 一键恢复设备默认画面 */
app.post('/api/devices/:code/reset', requireAdmin, (req, res) => {
  const device = resetDeviceToDefault(req.params.code, {
    defaultItem: req.body?.defaultItem,
    defaultUrl: req.body?.defaultUrl,
  })
  if (!device) return res.status(404).json({ message: '设备不存在' })
  pushToDevice(device.code, device)
  res.json({ device })
})

/** 心跳 */
app.post('/api/devices/:code/heartbeat', (req, res) => {
  touchDevice(req.params.code)
  res.json({ ok: true, serverTime: new Date().toISOString() })
})

/** SSE 实时订阅 */
app.get('/api/stream/:code', (req, res) => {
  const code = req.params.code
  const existing = getDevice(code, { autoRegister: false })
  if (!existing) {
    return res.status(404).json({ message: '设备不存在' })
  }
  touchDevice(existing.code)
  const device = getDevice(existing.code)

  res.setHeader('Content-Type', 'text/event-stream; charset=utf-8')
  res.setHeader('Cache-Control', 'no-cache, no-transform')
  res.setHeader('Connection', 'keep-alive')
  res.setHeader('X-Accel-Buffering', 'no')
  res.flushHeaders?.()

  if (!sseClients.has(device.code)) {
    sseClients.set(device.code, new Set())
  }
  sseClients.get(device.code).add(res)

  // 建立连接后立刻推一次最新配置
  res.write(`event: config\ndata: ${JSON.stringify(device)}\n\n`)

  const pingTimer = setInterval(() => {
    touchDevice(device.code)
    try {
      res.write(`: ping ${Date.now()}\n\n`)
    } catch {
      clearInterval(pingTimer)
    }
  }, 25 * 1000)

  req.on('close', () => {
    clearInterval(pingTimer)
    const set = sseClients.get(device.code)
    if (set) {
      set.delete(res)
      if (set.size === 0) sseClients.delete(device.code)
    }
  })
})

/** 生产环境托管构建后的前端静态文件 */
if (fs.existsSync(DIST_DIR)) {
  app.use(express.static(DIST_DIR))
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api/') || req.path.startsWith('/uploads/')) {
      return next()
    }
    res.sendFile(path.join(DIST_DIR, 'index.html'))
  })
}

app.listen(PORT, '0.0.0.0', () => {
  console.log(`[ScreenCast] Server running at http://localhost:${PORT}`)
  console.log(`[ScreenCast] Admin UI:  http://localhost:${PORT}/admin`)
  console.log(`[ScreenCast] Player UI: http://localhost:${PORT}/player?code=room-101`)
})
