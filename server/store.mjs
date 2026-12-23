import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import crypto from 'node:crypto'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const DATA_DIR = path.resolve(__dirname, '../data')
const DB_PATH = path.join(DATA_DIR, 'db.json')

const ONLINE_THRESHOLD_MS = 65 * 1000

/** 内存心跳表，避免高频写盘 */
const lastSeenMap = new Map()

function ensureDataDir() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true })
  }
}

function createDefaultDb() {
  const now = new Date().toISOString()
  return {
    auth: {
      passwordHash: '',
      passwordSalt: '',
      updatedAt: null,
    },
    settings: {
      brandLogo: '',
      brandLogoBg: true,
    },
    devices: [
      {
        code: 'room-101',
        name: '一楼一号会议室（示例）',
        group: '一楼会议室',
        defaultUrl: '',
        defaultItem: null,
        items: [],
        overrideItem: null,
        overrideExpireAt: null,
        marqueeText: '',
        reloadVersion: 1,
        updatedAt: now,
      },
    ],
  }
}

function hashPassword(password, salt) {
  return crypto.scryptSync(String(password), String(salt), 64).toString('hex')
}

export function hasAdminPassword() {
  const db = loadDb()
  return Boolean(db.auth?.passwordHash && db.auth?.passwordSalt)
}

export function setAdminPassword(newPassword) {
  const pwd = String(newPassword || '')
  if (pwd.length < 4) {
    throw new Error('密码长度不能少于 4 位')
  }
  const db = loadDb()
  const salt = crypto.randomBytes(16).toString('hex')
  db.auth = {
    passwordHash: hashPassword(pwd, salt),
    passwordSalt: salt,
    updatedAt: new Date().toISOString(),
  }
  persistDb()
}

export function verifyAdminPassword(password) {
  const db = loadDb()
  const storedHash = db.auth?.passwordHash
  const storedSalt = db.auth?.passwordSalt
  if (!storedHash || !storedSalt) return false
  const candidate = hashPassword(String(password || ''), storedSalt)
  const a = Buffer.from(storedHash, 'hex')
  const b = Buffer.from(candidate, 'hex')
  if (a.length !== b.length) return false
  return crypto.timingSafeEqual(a, b)
}

let dbCache = null

function loadDb() {
  if (dbCache) return dbCache
  ensureDataDir()
  if (!fs.existsSync(DB_PATH)) {
    dbCache = createDefaultDb()
    persistDb()
    return dbCache
  }
  try {
    const raw = fs.readFileSync(DB_PATH, 'utf-8')
    const parsed = JSON.parse(raw)
    if (!Array.isArray(parsed.devices)) {
      throw new Error('Invalid db format')
    }
    if (!parsed.auth || typeof parsed.auth !== 'object') {
      parsed.auth = { passwordHash: '', passwordSalt: '', updatedAt: null }
    }
    if (!parsed.settings || typeof parsed.settings !== 'object') {
      parsed.settings = { brandLogo: '', brandLogoBg: true }
    } else if (parsed.settings.brandLogoBg === undefined) {
      parsed.settings.brandLogoBg = true
    }
    dbCache = parsed
  } catch {
    dbCache = createDefaultDb()
    persistDb()
  }
  return dbCache
}

function persistDb() {
  ensureDataDir()
  const tmpPath = `${DB_PATH}.tmp`
  fs.writeFileSync(tmpPath, JSON.stringify(dbCache, null, 2), 'utf-8')
  fs.renameSync(tmpPath, DB_PATH)
}

function normalizeCode(code) {
  return String(code || '')
    .trim()
    .replace(/[^a-zA-Z0-9_-]/g, '-')
    .slice(0, 64)
}

function sanitizeItem(item) {
  if (!item || typeof item !== 'object') return null
  const type = ['url', 'image', 'text', 'video'].includes(item.type) ? item.type : 'text'
  const durationSec = Math.max(3, Number(item.durationSec) || 15)
  const base = {
    id: item.id || crypto.randomUUID(),
    type,
    durationSec,
  }
  if (type === 'url') {
    return { ...base, url: String(item.url || '').trim() }
  }
  if (type === 'image') {
    return {
      ...base,
      url: String(item.url || '').trim(),
      fit: item.fit === 'contain' ? 'contain' : 'cover',
    }
  }
  if (type === 'video') {
    return { ...base, url: String(item.url || '').trim() }
  }
  return {
    ...base,
    title: String(item.title || ''),
    subtitle: String(item.subtitle || ''),
    theme: String(item.theme || 'navy'),
    bgColor: String(item.bgColor || ''),
    bgImage: String(item.bgImage || '').trim(),
    textColor: String(item.textColor || ''),
  }
}

function hasEffectiveItemContent(item) {
  if (!item || typeof item !== 'object') return false
  if (item.type === 'url' || item.type === 'image' || item.type === 'video') {
    return Boolean(String(item.url || '').trim())
  }
  return Boolean(
    String(item.title || '').trim() ||
      String(item.subtitle || '').trim() ||
      String(item.bgImage || '').trim()
  )
}

function resolveStoredDefaultItem(device) {
  if (device?.defaultItem) {
    const sanitized = sanitizeItem(device.defaultItem)
    if (sanitized && hasEffectiveItemContent(sanitized)) return sanitized
  }
  const legacyUrl = String(device?.defaultUrl || '').trim()
  if (legacyUrl) {
    return {
      id: crypto.randomUUID(),
      type: 'url',
      url: legacyUrl,
      durationSec: 60,
    }
  }
  return null
}

export function getSettings() {
  const db = loadDb()
  return {
    brandLogo: String(db.settings?.brandLogo || '').trim(),
    brandLogoBg: db.settings?.brandLogoBg !== false,
  }
}

export function updateSettings(patch = {}) {
  const db = loadDb()
  if (!db.settings || typeof db.settings !== 'object') {
    db.settings = { brandLogo: '', brandLogoBg: true }
  }
  if (patch.brandLogo !== undefined) {
    db.settings.brandLogo = String(patch.brandLogo || '').trim()
  }
  if (patch.brandLogoBg !== undefined) {
    db.settings.brandLogoBg = Boolean(patch.brandLogoBg)
  }
  persistDb()
  return getSettings()
}

function enrichDevice(device) {
  const db = loadDb()
  const lastSeenMs = lastSeenMap.get(device.code) || 0
  const online = lastSeenMs > 0 && Date.now() - lastSeenMs < ONLINE_THRESHOLD_MS
  const overrideActive = Boolean(
    device.overrideItem &&
      (!device.overrideExpireAt || new Date(device.overrideExpireAt).getTime() > Date.now())
  )
  const effectiveDefaultItem = resolveStoredDefaultItem(device)
  return {
    defaultUrl: '',
    ...device,
    defaultItem: effectiveDefaultItem,
    brandLogo: String(db.settings?.brandLogo || '').trim(),
    brandLogoBg: db.settings?.brandLogoBg !== false,
    lastSeenAt: lastSeenMs ? new Date(lastSeenMs).toISOString() : null,
    online,
    overrideActive,
    serverTime: new Date().toISOString(),
  }
}

export function touchDevice(code) {
  const normalized = normalizeCode(code)
  if (!normalized) return
  lastSeenMap.set(normalized, Date.now())
}

export function listDevices() {
  const db = loadDb()
  return db.devices.map(enrichDevice)
}

export function getDevice(code, { autoRegister = false } = {}) {
  const normalized = normalizeCode(code)
  if (!normalized) return null
  const db = loadDb()
  let device = db.devices.find((d) => d.code === normalized)
  if (!device && autoRegister) {
    device = {
      code: normalized,
      name: `未命名屏幕 (${normalized})`,
      group: '默认分组',
      defaultUrl: '',
      defaultItem: null,
      items: [],
      overrideItem: null,
      overrideExpireAt: null,
      marqueeText: '',
      reloadVersion: 1,
      updatedAt: new Date().toISOString(),
    }
    db.devices.push(device)
    persistDb()
  }
  return device ? enrichDevice(device) : null
}

export function upsertDevice(rawCode, patch = {}, { rejectDuplicate = false } = {}) {
  const code = normalizeCode(rawCode || patch.code)
  if (!code) {
    throw new Error('设备编码不能为空')
  }
  const db = loadDb()
  let device = db.devices.find((d) => d.code === code)
  if (device && rejectDuplicate) {
    const err = new Error(`设备编码「${code}」已存在，请更换其他编码`)
    err.status = 409
    throw err
  }
  const now = new Date().toISOString()

  if (!device) {
    const defaultUrl = String(patch.defaultUrl || '').trim()
    const defaultItem =
      patch.defaultItem !== undefined
        ? patch.defaultItem
          ? sanitizeItem(patch.defaultItem)
          : null
        : defaultUrl
          ? sanitizeItem({ type: 'url', url: defaultUrl, durationSec: 60 })
          : null
    device = {
      code,
      name: String(patch.name || code).trim(),
      group: String(patch.group || '默认分组').trim(),
      defaultUrl: defaultItem?.type === 'url' ? defaultItem.url || '' : '',
      defaultItem,
      items: Array.isArray(patch.items) ? patch.items.map(sanitizeItem).filter(Boolean) : [],
      overrideItem: patch.overrideItem ? sanitizeItem(patch.overrideItem) : null,
      overrideExpireAt: patch.overrideExpireAt || null,
      marqueeText: String(patch.marqueeText || ''),
      reloadVersion: 1,
      updatedAt: now,
    }
    db.devices.push(device)
  } else {
    if (patch.name !== undefined) device.name = String(patch.name).trim() || code
    if (patch.group !== undefined) device.group = String(patch.group).trim() || '默认分组'
    if (patch.defaultItem !== undefined) {
      device.defaultItem = patch.defaultItem ? sanitizeItem(patch.defaultItem) : null
      device.defaultUrl = device.defaultItem?.type === 'url' ? device.defaultItem.url || '' : ''
    } else if (patch.defaultUrl !== undefined) {
      const nextUrl = String(patch.defaultUrl || '').trim()
      device.defaultUrl = nextUrl
      device.defaultItem = nextUrl
        ? sanitizeItem({ type: 'url', url: nextUrl, durationSec: 60 })
        : null
    }
    if (Array.isArray(patch.items)) {
      device.items = patch.items.map(sanitizeItem).filter(Boolean)
    }
    if (patch.overrideItem !== undefined) {
      device.overrideItem = patch.overrideItem ? sanitizeItem(patch.overrideItem) : null
    }
    if (patch.overrideExpireAt !== undefined) {
      device.overrideExpireAt = patch.overrideExpireAt || null
    }
    if (patch.marqueeText !== undefined) {
      device.marqueeText = String(patch.marqueeText || '')
    }
    if (patch.bumpReload) {
      device.reloadVersion = (Number(device.reloadVersion) || 1) + 1
    }
    device.updatedAt = now
  }

  persistDb()
  return enrichDevice(device)
}

export function deleteDevice(code) {
  const normalized = normalizeCode(code)
  const db = loadDb()
  const idx = db.devices.findIndex((d) => d.code === normalized)
  if (idx === -1) return false
  db.devices.splice(idx, 1)
  lastSeenMap.delete(normalized)
  persistDb()
  return true
}

export function bumpDeviceReload(code) {
  const normalized = normalizeCode(code)
  const db = loadDb()
  const device = db.devices.find((d) => d.code === normalized)
  if (!device) return null
  device.reloadVersion = (Number(device.reloadVersion) || 1) + 1
  device.updatedAt = new Date().toISOString()
  persistDb()
  return enrichDevice(device)
}

export function resetDeviceToDefault(code, { defaultItem, defaultUrl } = {}) {
  const normalized = normalizeCode(code)
  const db = loadDb()
  const device = db.devices.find((d) => d.code === normalized)
  if (!device) return null

  if (defaultItem !== undefined) {
    device.defaultItem = defaultItem ? sanitizeItem(defaultItem) : null
    device.defaultUrl = device.defaultItem?.type === 'url' ? device.defaultItem.url || '' : ''
  } else if (defaultUrl !== undefined) {
    const nextUrl = String(defaultUrl || '').trim()
    device.defaultUrl = nextUrl
    device.defaultItem = nextUrl
      ? sanitizeItem({ type: 'url', url: nextUrl, durationSec: 60 })
      : null
  }

  const effectiveDefault = resolveStoredDefaultItem(device)
  device.items = effectiveDefault
    ? [sanitizeItem({ ...effectiveDefault, id: crypto.randomUUID() })]
    : []
  device.overrideItem = null
  device.overrideExpireAt = null
  device.marqueeText = ''
  device.updatedAt = new Date().toISOString()
  persistDb()
  return enrichDevice(device)
}

export function batchUpdateDevices(codes = [], payload = {}) {
  const db = loadDb()
  const codeSet = new Set(codes.map(normalizeCode).filter(Boolean))
  const updated = []
  const now = new Date().toISOString()

  for (const device of db.devices) {
    if (codeSet.size > 0 && !codeSet.has(device.code)) continue

    if (payload.action === 'setItems' && Array.isArray(payload.items)) {
      const resolvedItems = []
      for (const rawItem of payload.items) {
        if (!rawItem || typeof rawItem !== 'object') continue

        // 方案 1：引用各屏自身的「默认展示内容」
        if (rawItem.type === 'deviceDefault') {
          const effectiveDefault = resolveStoredDefaultItem(device)
          if (effectiveDefault) {
            const durationSec = Math.max(
              3,
              Number(rawItem.durationSec) || Number(effectiveDefault.durationSec) || 15
            )
            const merged = sanitizeItem({
              ...effectiveDefault,
              id: crypto.randomUUID(),
              durationSec,
            })
            if (merged) resolvedItems.push(merged)
          }
          continue
        }

        // 方案 2：按屏单独覆写（只覆盖非空字段，未填写的沿用通用内容）
        let mergedRaw = { ...rawItem }
        const override =
          rawItem.perDeviceOverrides && typeof rawItem.perDeviceOverrides === 'object'
            ? rawItem.perDeviceOverrides[device.code]
            : null
        if (override && typeof override === 'object') {
          if (typeof override.url === 'string' && override.url.trim()) {
            mergedRaw.url = override.url.trim()
          }
          if (typeof override.title === 'string' && override.title.trim()) {
            mergedRaw.title = override.title
          }
          if (typeof override.subtitle === 'string' && override.subtitle.trim()) {
            mergedRaw.subtitle = override.subtitle
          }
        }

        const sanitized = sanitizeItem({ ...mergedRaw, id: crypto.randomUUID() })
        if (sanitized) resolvedItems.push(sanitized)
      }
      device.items = resolvedItems
    } else if (payload.action === 'reset') {
      const effectiveDefault = resolveStoredDefaultItem(device)
      device.items = effectiveDefault
        ? [sanitizeItem({ ...effectiveDefault, id: crypto.randomUUID() })]
        : []
      device.overrideItem = null
      device.overrideExpireAt = null
      device.marqueeText = ''
    } else if (payload.action === 'setOverride' && payload.overrideItem) {
      device.overrideItem = sanitizeItem(payload.overrideItem)
      device.overrideExpireAt = payload.overrideExpireAt || null
    } else if (payload.action === 'clearOverride') {
      device.overrideItem = null
      device.overrideExpireAt = null
    } else if (payload.action === 'setMarquee') {
      device.marqueeText = String(payload.marqueeText || '')
    } else if (payload.action === 'reload') {
      device.reloadVersion = (Number(device.reloadVersion) || 1) + 1
    }

    device.updatedAt = now
    updated.push(enrichDevice(device))
  }

  if (updated.length > 0) {
    persistDb()
  }
  return updated
}
