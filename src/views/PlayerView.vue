<template>
  <div
    class="player-root"
    :class="{ 'hide-cursor': cursorHidden }"
    @dblclick="toggleFullscreen"
    @mousemove="onUserPointerActivity"
    @touchstart.passive="onUserPointerActivity"
  >
    <!-- 未指定设备编码时：仅选择已有屏幕 -->
    <div v-if="!deviceCode" class="setup-screen">
      <div class="setup-card">
        <div class="setup-head">
          <h1>{{ t('player.title') }}</h1>
          <button type="button" class="lang-btn" @click="toggleLocale">
            {{ t('lang.switch') }}
          </button>
        </div>
        <p class="setup-desc">
          {{ t('player.selectDesc', { param: '?code=room-101' }) }}
        </p>

        <!-- HTTPS 且未安装为独立 PWA 时显示安装引导条 -->
        <div v-if="showPwaBanner" class="pwa-banner">
          <div class="pwa-banner-body">
            <div class="pwa-banner-title">
              <span class="pwa-badge">PWA</span>
              <span>{{ t('player.pwaTitle') }}</span>
            </div>
            <p class="pwa-banner-desc">
              {{
                deferredInstallPrompt
                  ? t('player.pwaDescPrompt')
                  : isIosBrowser
                    ? t('player.pwaDescIos')
                    : t('player.pwaDescGeneric')
              }}
            </p>
          </div>
          <div class="pwa-banner-actions">
            <button
              v-if="deferredInstallPrompt"
              type="button"
              class="pwa-install-btn"
              @click="triggerPwaInstall"
            >
              {{ t('player.pwaInstallBtn') }}
            </button>
            <button type="button" class="pwa-dismiss-btn" @click="dismissPwaBanner">
              {{ t('player.pwaDismiss') }}
            </button>
          </div>
        </div>

        <div v-if="allDevices.length > 0" class="device-grid">
          <button
            v-for="d in allDevices"
            :key="d.code"
            type="button"
            class="device-tile"
            @click="enterCode(d.code)"
          >
            <span class="tile-name">{{ d.name }}</span>
            <span class="tile-meta">{{ d.group }} · {{ d.code }}</span>
          </button>
        </div>

        <p v-else class="setup-empty">{{ t('player.emptyDevices') }}</p>

        <p class="setup-switch-tip">{{ t('player.switchTip') }}</p>

        <!-- <div class="setup-footer">
          <router-link to="/admin" class="admin-link">{{ t('player.goAdmin') }}</router-link>
        </div> -->
      </div>
    </div>

    <!-- 指定的屏幕不存在 -->
    <div v-else-if="notFound" class="setup-screen">
      <div class="setup-card">
        <div class="setup-head">
          <h1>{{ t('player.notFoundTitle') }}</h1>
          <button type="button" class="lang-btn" @click="toggleLocale">
            {{ t('lang.switch') }}
          </button>
        </div>
        <p class="setup-desc">
          {{ t('player.notFoundDesc', { code: deviceCode }) }}
        </p>
        <div class="notfound-actions">
          <button type="button" class="btn-primary" @click="backToSelect">
            {{ t('player.backToSelect') }}
          </button>
          <router-link to="/admin" class="admin-link">{{ t('player.goAdmin') }}</router-link>
        </div>
      </div>
    </div>

    <!-- 正常播放画布 -->
    <template v-else>
      <!-- 无任何内容时的待机页 -->
      <div v-if="!currentItem" class="standby-screen">
        <div
          v-if="device?.brandLogo"
          class="standby-logo-badge"
          :class="{ 'no-bg': device?.brandLogoBg === false }"
        >
          <img :src="device.brandLogo" alt="Brand Logo" class="standby-logo" />
        </div>
        <div v-else class="standby-badge">ScreenCast</div>
        <div class="standby-clock">
          <div class="standby-time">{{ standbyTimeText }}</div>
          <div class="standby-date">{{ standbyDateText }}</div>
        </div>
        <h1 class="standby-title">{{ device?.name || deviceCode }}</h1>
        <p class="standby-sub">
          {{ t('player.standbySub') }} <code>{{ deviceCode }}</code>
        </p>
      </div>

      <!-- URL 类型节目：保活渲染，避免轮播切回时反复白屏重载 -->
      <iframe
        v-for="u in urlItemsToKeepAlive"
        :key="`${u.id}-${u.url}`"
        v-show="currentItem?.id === u.id && currentItem?.type === 'url'"
        :src="u.url"
        class="stage-iframe"
        frameborder="0"
        allow="autoplay; fullscreen"
        allowfullscreen
      />

      <!-- 图片类型节目 -->
      <div v-if="currentItem?.type === 'image'" class="stage-media">
        <img
          :src="currentItem.url"
          alt=""
          class="stage-image"
          :class="currentItem.fit === 'contain' ? 'fit-contain' : 'fit-cover'"
        />
      </div>

      <!-- 视频类型节目 -->
      <div v-else-if="currentItem?.type === 'video'" class="stage-media">
        <video
          :key="`${currentItem.id}-${currentItem.url}`"
          :src="currentItem.url"
          class="stage-video"
          autoplay
          muted
          loop
          playsinline
        />
      </div>

      <!-- 文案 / 欢迎牌类型节目 -->
      <div
        v-else-if="currentItem?.type === 'text'"
        class="stage-text"
        :style="resolveTextStageStyle(currentItem)"
      >
        <div v-if="currentItem.bgImage" class="stage-text-mask" />
        <div class="stage-text-inner">
          <h1 class="text-title" :style="{ color: resolveTextColor(currentItem) }">
            {{ currentItem.title || t('player.welcomeFallback') }}
          </h1>
          <p
            v-if="currentItem.subtitle"
            class="text-subtitle"
            :style="{ color: resolveSubTextColor(currentItem) }"
          >
            {{ currentItem.subtitle }}
          </p>
        </div>
      </div>

      <!-- 底部跑马灯插播 -->
      <div v-if="device?.marqueeText" class="marquee-bar">
        <div class="marquee-track">
          <span>{{ device.marqueeText }}</span>
        </div>
      </div>

      <!-- 左上角隐形热区：全屏/PWA 模式下 2 秒内连点 5 下可切回选屏页 -->
      <div
        class="corner-switch-hotspot"
        @click.stop="onCornerHotspotClick"
        @dblclick.stop
      />

      <!-- 离线微弱提示角标（不遮挡主体） -->
      <div v-if="offline" class="offline-pill">{{ t('player.reconnecting') }}</div>

      <!-- 非全屏且非 PWA 独立模式时展示右下角操作条（位于 iframe 之上，进入全屏自动隐藏） -->
      <div v-if="!isFullscreenMode" class="player-fab-group">
        <button
          v-if="showPwaBanner && deferredInstallPrompt"
          type="button"
          class="fullscreen-fab pwa-fab"
          :title="t('player.pwaTitle')"
          @click.stop="triggerPwaInstall"
        >
          <span>{{ t('player.pwaInstallBtn') }}</span>
        </button>
        <button
          type="button"
          class="fullscreen-fab"
          :title="t('player.switchScreenTitle')"
          @click.stop="openScreenPicker"
        >
          <span>{{ t('player.switchScreen') }}</span>
        </button>
        <button
          type="button"
          class="fullscreen-fab"
          :title="t('player.fullscreenTitle')"
          @click.stop="enterFullscreen"
        >
          <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M8 3H5a2 2 0 0 0-2 2v3m18 0V5a2 2 0 0 0-2-2h-3m0 18h3a2 2 0 0 0 2-2v-3M3 16v3a2 2 0 0 0 2 2h3" />
          </svg>
          <span>{{ t('player.fullscreen') }}</span>
        </button>
      </div>
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { fetchDevice, fetchDevices } from '../api'
import { useI18n } from '../i18n'
import { TEXT_THEME_PRESETS, type DeviceConfig, type PlayItem } from '../types'

const { t, locale, toggleLocale, formatStandbyDate } = useI18n()

const POLL_INTERVAL_MS = 30 * 1000

const route = useRoute()
const router = useRouter()

const deviceCode = computed(() => {
  const fromParam = route.params.code
  const fromQuery = route.query.code
  const raw = Array.isArray(fromParam)
    ? fromParam[0]
    : fromParam || (Array.isArray(fromQuery) ? fromQuery[0] : fromQuery)
  return String(raw || '').trim()
})

const allDevices = ref<DeviceConfig[]>([])

const device = ref<DeviceConfig | null>(null)
const notFound = ref(false)
const offline = ref(false)
const nowMs = ref(Date.now())
const activeIndex = ref(0)

const pad2 = (n: number) => String(n).padStart(2, '0')

const standbyTimeText = computed(() => {
  const d = new Date(nowMs.value)
  return `${pad2(d.getHours())}:${pad2(d.getMinutes())}:${pad2(d.getSeconds())}`
})

const standbyDateText = computed(() => formatStandbyDate(nowMs.value, locale.value))
const isFullscreenMode = ref(false)
const cursorHidden = ref(false)

// PWA 安装引导（仅 HTTPS 且未以独立 PWA 运行时展示）
interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>
}

const PWA_DISMISS_KEY = 'screencast:pwa_install_dismissed'
const deferredInstallPrompt = ref<BeforeInstallPromptEvent | null>(null)
const isHttpsContext = ref(false)
const isStandaloneApp = ref(false)
const isIosBrowser = ref(false)
const pwaDismissed = ref(false)

const showPwaBanner = computed(
  () => isHttpsContext.value && !isStandaloneApp.value && !pwaDismissed.value
)

function detectStandalonePwa(): boolean {
  const isStandalone =
    window.matchMedia?.('(display-mode: standalone)').matches ||
    Boolean((navigator as Navigator & { standalone?: boolean }).standalone)
  // macOS 浏览器全屏/F11 也会触发 (display-mode: fullscreen)，但仍有地址栏（outerHeight - innerHeight > 20）
  const isChromelessFullscreen =
    window.matchMedia?.('(display-mode: fullscreen)').matches &&
    Math.abs(window.outerHeight - window.innerHeight) < 20
  return isStandalone || isChromelessFullscreen
}

function onBeforeInstallPrompt(ev: Event) {
  ev.preventDefault()
  deferredInstallPrompt.value = ev as BeforeInstallPromptEvent
  isStandaloneApp.value = false
}

function onAppInstalled() {
  deferredInstallPrompt.value = null
  isStandaloneApp.value = true
}

async function triggerPwaInstall() {
  const promptEv = deferredInstallPrompt.value
  if (!promptEv) return
  try {
    await promptEv.prompt()
    const choice = await promptEv.userChoice
    if (choice.outcome === 'accepted') {
      isStandaloneApp.value = true
    }
  } catch {
    // ignore
  } finally {
    deferredInstallPrompt.value = null
  }
}

function dismissPwaBanner() {
  pwaDismissed.value = true
  try {
    localStorage.setItem(PWA_DISMISS_KEY, '1')
  } catch {
    // ignore
  }
}

let initialReloadVersion: number | null = null
let eventSource: EventSource | null = null
let pollTimer: ReturnType<typeof setInterval> | null = null
let clockTimer: ReturnType<typeof setInterval> | null = null
let rotateTimer: ReturnType<typeof setTimeout> | null = null
let cursorTimer: ReturnType<typeof setTimeout> | null = null
let wakeLockSentinel: { release: () => Promise<void> } | null = null

const cacheKey = (code: string) => `screencast:cache:${code}`
const LAST_CODE_KEY = 'screencast:last_code'

function getLastCode(): string {
  try {
    return (localStorage.getItem(LAST_CODE_KEY) || '').trim()
  } catch {
    return ''
  }
}

function saveLastCode(code: string) {
  try {
    if (code.trim()) localStorage.setItem(LAST_CODE_KEY, code.trim())
  } catch {
    // ignore
  }
}

function clearLastCodeIfMatch(code: string) {
  try {
    if (getLastCode() === code.trim()) {
      localStorage.removeItem(LAST_CODE_KEY)
    }
  } catch {
    // ignore
  }
}

let cornerTapCount = 0
let cornerTapTimer: ReturnType<typeof setTimeout> | null = null

function onCornerHotspotClick() {
  cornerTapCount += 1
  if (cornerTapTimer) clearTimeout(cornerTapTimer)
  if (cornerTapCount >= 5) {
    cornerTapCount = 0
    openScreenPicker()
    return
  }
  cornerTapTimer = setTimeout(() => {
    cornerTapCount = 0
  }, 2000)
}

function openScreenPicker() {
  notFound.value = false
  router.replace({ path: '/player', query: { select: '1' } })
}

function loadCache(code: string) {
  try {
    const raw = localStorage.getItem(cacheKey(code))
    if (raw) {
      device.value = JSON.parse(raw)
    }
  } catch {
    // ignore
  }
}

function applyDeviceConfig(next: DeviceConfig) {
  if (
    initialReloadVersion !== null &&
    next.reloadVersion &&
    next.reloadVersion > initialReloadVersion
  ) {
    window.location.reload()
    return
  }
  if (initialReloadVersion === null && next.reloadVersion) {
    initialReloadVersion = next.reloadVersion
  }

  const prevListSig = JSON.stringify((device.value?.items || []).map((i) => i.id))
  const nextListSig = JSON.stringify((next.items || []).map((i) => i.id))
  device.value = next
  offline.value = false

  if (prevListSig !== nextListSig) {
    activeIndex.value = 0
  }

  try {
    localStorage.setItem(cacheKey(next.code), JSON.stringify(next))
  } catch {
    // ignore
  }

  if (next.name) {
    document.title = `${next.name} - ScreenCast`
  }
}

const activeOverride = computed<PlayItem | null>(() => {
  const d = device.value
  if (!d?.overrideItem) return null
  if (d.overrideExpireAt) {
    const exp = new Date(d.overrideExpireAt).getTime()
    if (!Number.isNaN(exp) && exp <= nowMs.value) {
      return null
    }
  }
  return d.overrideItem
})

const playlist = computed<PlayItem[]>(() => {
  return (device.value?.items || []).filter((item) => {
    if (item.type === 'url' || item.type === 'image' || item.type === 'video') {
      return Boolean(item.url?.trim())
    }
    return true
  })
})

const currentItem = computed<PlayItem | null>(() => {
  if (activeOverride.value) return activeOverride.value
  if (playlist.value.length === 0) return null
  return playlist.value[activeIndex.value % playlist.value.length] || null
})

/** 所有需要保活的 URL 项（默认列表 + 当前插播），避免轮播切回时重新加载 iframe */
const urlItemsToKeepAlive = computed<PlayItem[]>(() => {
  const map = new Map<string, PlayItem>()
  for (const item of playlist.value) {
    if (item.type === 'url' && item.url) {
      map.set(`${item.id}-${item.url}`, item)
    }
  }
  if (activeOverride.value?.type === 'url' && activeOverride.value.url) {
    const o = activeOverride.value
    map.set(`${o.id}-${o.url}`, o)
  }
  return Array.from(map.values())
})

function scheduleNextRotation() {
  if (rotateTimer) {
    clearTimeout(rotateTimer)
    rotateTimer = null
  }
  if (activeOverride.value) return
  if (playlist.value.length <= 1) return
  const item = currentItem.value
  const sec = Math.max(3, Number(item?.durationSec) || 15)
  rotateTimer = setTimeout(() => {
    activeIndex.value = (activeIndex.value + 1) % playlist.value.length
    scheduleNextRotation()
  }, sec * 1000)
}

watch([() => activeOverride.value?.id, playlist, activeIndex], () => {
  scheduleNextRotation()
})

function resolveTextStageStyle(item: PlayItem) {
  const style: Record<string, string> = {}
  if (item.bgImage) {
    style.backgroundImage = `url(${item.bgImage})`
    style.backgroundSize = 'cover'
    style.backgroundPosition = 'center'
  } else if (item.theme && item.theme !== 'custom' && TEXT_THEME_PRESETS[item.theme]) {
    style.background = TEXT_THEME_PRESETS[item.theme].bg
  } else {
    style.background = item.bgColor || TEXT_THEME_PRESETS.navy.bg
  }
  return style
}

function resolveTextColor(item: PlayItem) {
  if (item.textColor) return item.textColor
  if (item.theme && item.theme !== 'custom' && TEXT_THEME_PRESETS[item.theme]) {
    return TEXT_THEME_PRESETS[item.theme].color
  }
  return '#ffffff'
}

function resolveSubTextColor(item: PlayItem) {
  if (item.textColor) return item.textColor
  if (item.theme && item.theme !== 'custom' && TEXT_THEME_PRESETS[item.theme]) {
    return TEXT_THEME_PRESETS[item.theme].subColor
  }
  return 'rgba(255,255,255,0.82)'
}

function cleanupConnection() {
  if (eventSource) {
    eventSource.close()
    eventSource = null
  }
  if (pollTimer) {
    clearInterval(pollTimer)
    pollTimer = null
  }
  if (rotateTimer) {
    clearTimeout(rotateTimer)
    rotateTimer = null
  }
}

async function syncOnce(code: string): Promise<'ok' | 'not_found' | 'offline'> {
  try {
    const data = await fetchDevice(code, false)
    notFound.value = false
    saveLastCode(code)
    applyDeviceConfig(data)
    return 'ok'
  } catch (err: any) {
    if (String(err?.message || '').includes('设备不存在')) {
      notFound.value = true
      device.value = null
      offline.value = false
      cleanupConnection()
      clearLastCodeIfMatch(code)
      try {
        localStorage.removeItem(cacheKey(code))
      } catch {
        // ignore
      }
      return 'not_found'
    }
    offline.value = true
    return 'offline'
  }
}

async function startStream(code: string) {
  cleanupConnection()
  notFound.value = false
  initialReloadVersion = null
  loadCache(code)

  const status = await syncOnce(code)
  if (status === 'not_found' || deviceCode.value !== code) return

  eventSource = new EventSource(`/api/stream/${encodeURIComponent(code)}`)
  eventSource.addEventListener('config', (ev) => {
    try {
      const data = JSON.parse((ev as MessageEvent).data) as DeviceConfig
      notFound.value = false
      applyDeviceConfig(data)
    } catch {
      // ignore
    }
  })
  eventSource.onerror = () => {
    offline.value = true
  }
  eventSource.onopen = () => {
    offline.value = false
  }

  pollTimer = setInterval(() => {
    syncOnce(code)
  }, POLL_INTERVAL_MS)
}

function enterCode(code: string) {
  const cleaned = code.trim()
  if (!cleaned) return
  saveLastCode(cleaned)
  enterFullscreen()
  router.replace({ path: '/player', query: { code: cleaned } })
}

function backToSelect() {
  openScreenPicker()
}

function checkFullscreenState() {
  const doc = document as Document & { webkitFullscreenElement?: Element | null }
  const isNativeFs = Boolean(doc.fullscreenElement || doc.webkitFullscreenElement)
  const isStandalone = detectStandalonePwa()
  isFullscreenMode.value = isNativeFs || isStandalone
  if (isFullscreenMode.value) {
    scheduleCursorHide()
  } else {
    cursorHidden.value = false
    if (cursorTimer) {
      clearTimeout(cursorTimer)
      cursorTimer = null
    }
  }
}

function enterFullscreen() {
  const el = document.documentElement as HTMLElement & {
    webkitRequestFullscreen?: () => Promise<void> | void
  }
  if (el.requestFullscreen) {
    el.requestFullscreen().catch(() => {})
  } else if (el.webkitRequestFullscreen) {
    try {
      el.webkitRequestFullscreen()
    } catch {
      // ignore
    }
  }
}

function exitFullscreen() {
  const doc = document as Document & {
    webkitExitFullscreen?: () => Promise<void> | void
  }
  if (doc.exitFullscreen) {
    doc.exitFullscreen().catch(() => {})
  } else if (doc.webkitExitFullscreen) {
    try {
      doc.webkitExitFullscreen()
    } catch {
      // ignore
    }
  }
}

function toggleFullscreen() {
  const doc = document as Document & { webkitFullscreenElement?: Element | null }
  if (!doc.fullscreenElement && !doc.webkitFullscreenElement) {
    enterFullscreen()
  } else {
    exitFullscreen()
  }
}

function scheduleCursorHide() {
  if (cursorTimer) clearTimeout(cursorTimer)
  if (!deviceCode.value || !isFullscreenMode.value) {
    cursorHidden.value = false
    return
  }
  cursorTimer = setTimeout(() => {
    cursorHidden.value = true
  }, 3000)
}

function onUserPointerActivity() {
  cursorHidden.value = false
  if (isFullscreenMode.value && deviceCode.value) {
    scheduleCursorHide()
  }
}

async function requestWakeLock() {
  if (!deviceCode.value || document.visibilityState !== 'visible') return
  const nav = navigator as Navigator & {
    wakeLock?: { request: (type: 'screen') => Promise<{ release: () => Promise<void> }> }
  }
  if (!nav.wakeLock || wakeLockSentinel) return
  try {
    wakeLockSentinel = await nav.wakeLock.request('screen')
  } catch {
    wakeLockSentinel = null
  }
}

async function releaseWakeLock() {
  if (!wakeLockSentinel) return
  try {
    await wakeLockSentinel.release()
  } catch {
    // ignore
  } finally {
    wakeLockSentinel = null
  }
}

function onVisibilityChange() {
  if (document.visibilityState === 'visible') {
    requestWakeLock()
  } else {
    releaseWakeLock()
  }
}

watch(
  deviceCode,
  async (code) => {
    if (code) {
      startStream(code)
      requestWakeLock()
      scheduleCursorHide()
    } else {
      cleanupConnection()
      releaseWakeLock()
      cursorHidden.value = false
      notFound.value = false
      device.value = null
      const forceSelect = route.query.select === '1'
      const lastCode = !forceSelect ? getLastCode() : ''
      if (lastCode) {
        router.replace({ path: '/player', query: { code: lastCode } })
        return
      }
      try {
        allDevices.value = await fetchDevices()
      } catch {
        allDevices.value = []
      }
    }
  },
  { immediate: true }
)

onMounted(() => {
  isHttpsContext.value = window.location.protocol === 'https:'
  isStandaloneApp.value = detectStandalonePwa()
  const ua = navigator.userAgent || ''
  isIosBrowser.value =
    /iPad|iPhone|iPod/.test(ua) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  try {
    pwaDismissed.value = localStorage.getItem(PWA_DISMISS_KEY) === '1'
  } catch {
    pwaDismissed.value = false
  }
  window.addEventListener('beforeinstallprompt', onBeforeInstallPrompt)
  window.addEventListener('appinstalled', onAppInstalled)

  checkFullscreenState()
  document.addEventListener('fullscreenchange', checkFullscreenState)
  document.addEventListener('webkitfullscreenchange', checkFullscreenState)
  document.addEventListener('visibilitychange', onVisibilityChange)
  clockTimer = setInterval(() => {
    nowMs.value = Date.now()
  }, 1000)
})

onBeforeUnmount(() => {
  cleanupConnection()
  releaseWakeLock()
  window.removeEventListener('beforeinstallprompt', onBeforeInstallPrompt)
  window.removeEventListener('appinstalled', onAppInstalled)
  document.removeEventListener('fullscreenchange', checkFullscreenState)
  document.removeEventListener('webkitfullscreenchange', checkFullscreenState)
  document.removeEventListener('visibilitychange', onVisibilityChange)
  if (clockTimer) clearInterval(clockTimer)
  if (cursorTimer) clearTimeout(cursorTimer)
  if (cornerTapTimer) clearTimeout(cornerTapTimer)
})
</script>

<style scoped>
.player-root {
  position: relative;
  width: 100vw;
  height: 100vh;
  height: 100dvh;
  overflow: hidden;
  background: #101622;
  color: #eef3fa;
  user-select: none;
  touch-action: manipulation;
}

.player-root.hide-cursor,
.player-root.hide-cursor * {
  cursor: none !important;
}

.corner-switch-hotspot {
  position: fixed;
  top: 0;
  left: 0;
  width: 68px;
  height: 68px;
  z-index: 35;
  background: transparent;
}

.player-fab-group {
  position: fixed;
  right: 18px;
  bottom: 18px;
  z-index: 30;
  display: inline-flex;
  align-items: center;
  gap: 8px;
}

.fullscreen-fab {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 8px 14px;
  border-radius: 999px;
  border: 1px solid rgba(255, 255, 255, 0.22);
  background: rgba(16, 22, 34, 0.72);
  backdrop-filter: blur(8px);
  color: #eef3fa;
  font-size: 13px;
  font-weight: 500;
  cursor: pointer;
  opacity: 0.78;
  transition: opacity 0.2s ease, background 0.2s ease;
}

.setup-switch-tip {
  margin: 4px 0 0;
  font-size: 12px;
  color: #8ea4c2;
  line-height: 1.5;
}

.fullscreen-fab:hover {
  opacity: 1;
  background: rgba(37, 99, 235, 0.88);
}

.pwa-fab {
  border-color: rgba(96, 165, 250, 0.45);
  background: rgba(37, 99, 235, 0.78);
}

.pwa-banner {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 14px 16px;
  margin-bottom: 20px;
  border-radius: 12px;
  background: rgba(59, 130, 246, 0.14);
  border: 1px solid rgba(96, 165, 250, 0.32);
}

.pwa-banner-body {
  min-width: 0;
  flex: 1;
}

.pwa-banner-title {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 14px;
  font-weight: 600;
  color: #f1f5f9;
  margin-bottom: 4px;
}

.pwa-badge {
  display: inline-flex;
  align-items: center;
  padding: 1px 7px;
  border-radius: 999px;
  background: #2563eb;
  color: #fff;
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 0.04em;
}

.pwa-banner-desc {
  margin: 0;
  font-size: 12px;
  line-height: 1.5;
  color: #cbd5e1;
}

.pwa-banner-actions {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-shrink: 0;
}

.pwa-install-btn {
  padding: 7px 14px;
  border-radius: 8px;
  border: none;
  background: #2563eb;
  color: #fff;
  font-size: 13px;
  font-weight: 500;
  cursor: pointer;
}

.pwa-install-btn:hover {
  background: #1d4ed8;
}

.pwa-dismiss-btn {
  padding: 7px 12px;
  border-radius: 8px;
  border: 1px solid rgba(255, 255, 255, 0.18);
  background: transparent;
  color: #cbd5e1;
  font-size: 12px;
  cursor: pointer;
}

.pwa-dismiss-btn:hover {
  background: rgba(255, 255, 255, 0.08);
}

@media (max-width: 600px) {
  .pwa-banner {
    flex-direction: column;
    align-items: flex-start;
  }
}

/* 引导页 */
.setup-screen {
  width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  background: linear-gradient(145deg, #1b283b 0%, #0f1726 100%);
  padding: 24px;
}

.setup-card {
  width: min(760px, 100%);
  padding: 36px;
  border-radius: 16px;
  background: rgba(255, 255, 255, 0.06);
  border: 1px solid rgba(255, 255, 255, 0.12);
  backdrop-filter: blur(10px);
}

.setup-card h1 {
  margin: 0;
  font-size: 28px;
  font-weight: 600;
}

.setup-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 8px;
}

.lang-btn {
  padding: 5px 12px;
  border-radius: 999px;
  border: 1px solid rgba(255, 255, 255, 0.22);
  background: rgba(255, 255, 255, 0.08);
  color: #e2e8f0;
  font-size: 12px;
  font-weight: 500;
  cursor: pointer;
}

.lang-btn:hover {
  background: rgba(255, 255, 255, 0.16);
}

.setup-desc {
  margin: 0 0 22px;
  color: #b7c5d8;
  font-size: 14px;
}

.setup-desc code {
  padding: 2px 6px;
  border-radius: 4px;
  background: rgba(0, 0, 0, 0.3);
  color: #ffd38a;
}

.setup-empty {
  margin: 0 0 18px;
  padding: 20px;
  border-radius: 10px;
  background: rgba(255, 255, 255, 0.04);
  border: 1px dashed rgba(255, 255, 255, 0.16);
  color: #9fb0c8;
  font-size: 14px;
  text-align: center;
}

.notfound-actions {
  display: flex;
  align-items: center;
  gap: 16px;
}

.code-form {
  display: flex;
  gap: 10px;
  margin-bottom: 24px;
}

.code-input {
  flex: 1;
  padding: 11px 14px;
  border-radius: 8px;
  border: 1px solid rgba(255, 255, 255, 0.2);
  background: rgba(0, 0, 0, 0.25);
  color: #fff;
  font-size: 15px;
  outline: none;
}

.code-input:focus {
  border-color: #4b8bff;
}

.btn-primary,
.btn-ghost {
  padding: 0 18px;
  border-radius: 8px;
  border: none;
  cursor: pointer;
  font-size: 14px;
  font-weight: 500;
}

.btn-primary {
  background: #3b82f6;
  color: #fff;
}

.btn-ghost {
  background: rgba(255, 255, 255, 0.12);
  color: #e5eef8;
}

.device-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(200px, 1fr));
  gap: 12px;
  margin-bottom: 22px;
}

.device-tile {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 14px 16px;
  border-radius: 10px;
  border: 1px solid rgba(255, 255, 255, 0.12);
  background: rgba(255, 255, 255, 0.06);
  color: #eef3fa;
  text-align: left;
  cursor: pointer;
}

.device-tile:hover {
  background: rgba(255, 255, 255, 0.14);
}

.tile-name {
  font-size: 15px;
  font-weight: 500;
}

.tile-meta {
  font-size: 12px;
  color: #9cb0c9;
}

.setup-footer {
  text-align: right;
}

.admin-link {
  color: #7ab3ff;
  font-size: 14px;
  text-decoration: none;
}

/* 待机页 */
.standby-screen {
  width: 100%;
  height: 100%;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: clamp(14px, 2.4vh, 26px);
  text-align: center;
  padding: clamp(24px, 4vw, 48px);
  background: radial-gradient(circle at 50% 25%, #243856 0%, #142033 55%, #0d1524 100%);
}

.standby-logo-badge {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: clamp(10px, 1.4vh, 16px) clamp(20px, 2.6vw, 32px);
  border-radius: 14px;
  background: rgba(255, 255, 255, 0.94);
  box-shadow: 0 10px 30px rgba(8, 14, 26, 0.36);
}

.standby-logo-badge.no-bg {
  padding: 0;
  border-radius: 0;
  background: transparent;
  box-shadow: none;
}

.standby-badge {
  padding: 6px 18px;
  border-radius: 999px;
  background: rgba(59, 130, 246, 0.18);
  border: 1px solid rgba(96, 165, 250, 0.34);
  color: #93c5fd;
  font-size: clamp(13px, 1.3vw, 18px);
  font-weight: 500;
  letter-spacing: 0.08em;
}

.standby-logo {
  height: clamp(32px, 5vh, 56px);
  width: auto;
  display: block;
}

.standby-clock {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: clamp(6px, 1vh, 12px);
  margin: clamp(4px, 1vh, 12px) 0;
}

.standby-time {
  font-size: clamp(56px, 11vw, 144px);
  font-weight: 600;
  line-height: 1.05;
  letter-spacing: 0.04em;
  font-variant-numeric: tabular-nums;
  color: #f8fbff;
  text-shadow: 0 8px 28px rgba(0, 0, 0, 0.35);
}

.standby-date {
  font-size: clamp(18px, 2.2vw, 32px);
  font-weight: 400;
  letter-spacing: 0.08em;
  color: #bfd1e8;
}

.standby-title {
  margin: 0;
  font-size: clamp(22px, 2.6vw, 38px);
  font-weight: 500;
  color: #e6eef9;
}

.standby-sub {
  margin: 0;
  color: #8ea4c2;
  font-size: clamp(13px, 1.2vw, 17px);
}

.standby-sub code {
  padding: 2px 8px;
  border-radius: 4px;
  background: rgba(255, 255, 255, 0.1);
  color: #ffd38a;
}

/* 节目画布 */
.stage-iframe {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  border: none;
  background: #0f1726;
  pointer-events: none;
}

.stage-media {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  background: #000;
  display: flex;
  align-items: center;
  justify-content: center;
}

.stage-image,
.stage-video {
  width: 100%;
  height: 100%;
  display: block;
}

.stage-image.fit-cover {
  object-fit: cover;
}

.stage-image.fit-contain {
  object-fit: contain;
}

.stage-video {
  object-fit: contain;
}

.stage-text {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: clamp(32px, 6vw, 96px);
  text-align: center;
}

.stage-text-mask {
  position: absolute;
  inset: 0;
  background: rgba(10, 16, 28, 0.48);
}

.stage-text-inner {
  position: relative;
  z-index: 1;
  max-width: 88vw;
}

.text-title {
  margin: 0;
  font-size: clamp(42px, 6.2vw, 96px);
  font-weight: 700;
  line-height: 1.24;
  letter-spacing: 3px;
  white-space: pre-wrap;
  word-break: break-word;
}

.text-subtitle {
  margin: clamp(18px, 3vh, 36px) 0 0;
  font-size: clamp(20px, 2.4vw, 38px);
  font-weight: 400;
  line-height: 1.5;
  white-space: pre-wrap;
}

/* 底部跑马灯 */
.marquee-bar {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  z-index: 20;
  height: clamp(44px, 5.5vh, 60px);
  background: rgba(15, 23, 42, 0.86);
  border-top: 1px solid rgba(255, 255, 255, 0.14);
  display: flex;
  align-items: center;
  overflow: hidden;
}

.marquee-track {
  display: inline-block;
  white-space: nowrap;
  padding-left: 100%;
  font-size: clamp(18px, 1.8vw, 26px);
  color: #fef3c7;
  animation: marquee-scroll 22s linear infinite;
}

@keyframes marquee-scroll {
  0% {
    transform: translateX(0);
  }
  100% {
    transform: translateX(-100%);
  }
}

.offline-pill {
  position: absolute;
  top: 12px;
  right: 12px;
  z-index: 30;
  padding: 4px 10px;
  border-radius: 999px;
  background: rgba(220, 38, 38, 0.78);
  color: #fff;
  font-size: 12px;
}
</style>
