export type PlayItemType = 'url' | 'image' | 'text' | 'video'

export type TextTheme = 'navy' | 'festive' | 'light' | 'gold' | 'custom'

export interface PlayItem {
  id: string
  type: PlayItemType
  durationSec?: number
  // url / image / video
  url?: string
  // image
  fit?: 'cover' | 'contain'
  // text
  title?: string
  subtitle?: string
  theme?: TextTheme
  bgColor?: string
  bgImage?: string
  textColor?: string
}

export interface PerDeviceItemOverride {
  url?: string
  title?: string
  subtitle?: string
}

export interface BatchPlayItem extends Omit<PlayItem, 'type'> {
  type: PlayItemType | 'deviceDefault'
  perDeviceOverrides?: Record<string, PerDeviceItemOverride>
}

export interface MaterialItem extends PlayItem {
  name: string
  source: 'manual' | 'recent'
  updatedAt: string
}

export interface SystemSettings {
  brandLogo: string
  brandLogoBg: boolean
}

export interface UpdateCheckResult {
  currentVersion: string
  latestVersion: string
  hasUpdate: boolean
  configured: boolean
  releaseUrl: string
  changelog: string
  publishedAt: string
  error: string
}

export interface DeviceConfig {
  code: string
  name: string
  group: string
  defaultUrl?: string
  defaultItem?: PlayItem | null
  brandLogo?: string
  brandLogoBg?: boolean
  items: PlayItem[]
  overrideItem: PlayItem | null
  overrideExpireAt: string | null
  marqueeText: string
  reloadVersion: number
  updatedAt: string
  lastSeenAt?: string | null
  online?: boolean
  overrideActive?: boolean
  serverTime?: string
}

export const TEXT_THEME_PRESETS: Record<
  Exclude<TextTheme, 'custom'>,
  { label: string; bg: string; color: string; subColor: string }
> = {
  navy: {
    label: '深邃商务蓝',
    bg: 'linear-gradient(135deg, #1b2a44 0%, #274060 55%, #162238 100%)',
    color: '#f5f8fd',
    subColor: 'rgba(226, 236, 248, 0.82)',
  },
  festive: {
    label: '迎宾中国红',
    bg: 'linear-gradient(135deg, #8e1b1b 0%, #c02828 52%, #7a1212 100%)',
    color: '#fff6d6',
    subColor: 'rgba(255, 240, 200, 0.88)',
  },
  gold: {
    label: '典雅黑金',
    bg: 'linear-gradient(135deg, #17171a 0%, #2a241b 55%, #141311 100%)',
    color: '#f6d88b',
    subColor: 'rgba(246, 216, 139, 0.8)',
  },
  light: {
    label: '简约浅灰',
    bg: 'linear-gradient(135deg, #f4f6f9 0%, #e5ebf3 100%)',
    color: '#1f2d3d',
    subColor: '#526273',
  },
}

export function createEmptyItem(type: PlayItemType = 'url'): PlayItem {
  const id =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
  if (type === 'url') {
    return { id, type: 'url', url: '', durationSec: 60 }
  }
  if (type === 'image') {
    return { id, type: 'image', url: '', fit: 'cover', durationSec: 15 }
  }
  if (type === 'video') {
    return { id, type: 'video', url: '', durationSec: 30 }
  }
  return {
    id,
    type: 'text',
    title: '热烈欢迎各位领导莅临指导',
    subtitle: '',
    theme: 'festive',
    bgImage: '',
    bgColor: '',
    textColor: '',
    durationSec: 15,
  }
}
