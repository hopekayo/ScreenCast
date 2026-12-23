import type {
  BatchPlayItem,
  DeviceConfig,
  PlayItem,
  SystemSettings,
  UpdateCheckResult,
} from './types'

const ADMIN_TOKEN_KEY = 'screencast:admin_token'

export function getAdminToken(): string {
  try {
    return localStorage.getItem(ADMIN_TOKEN_KEY) || ''
  } catch {
    return ''
  }
}

export function setAdminToken(token: string) {
  try {
    localStorage.setItem(ADMIN_TOKEN_KEY, token)
  } catch {
    // ignore
  }
}

export function clearAdminToken() {
  try {
    localStorage.removeItem(ADMIN_TOKEN_KEY)
  } catch {
    // ignore
  }
}

async function request<T>(url: string, options?: RequestInit): Promise<T> {
  const headers = new Headers(options?.headers)
  const token = getAdminToken()
  if (token && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${token}`)
  }
  const res = await fetch(url, { ...options, headers })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) {
    if (
      res.status === 401 &&
      url !== '/api/auth/login' &&
      url !== '/api/auth/change-password'
    ) {
      clearAdminToken()
      window.dispatchEvent(new CustomEvent('screencast:unauthorized'))
    }
    throw new Error(data?.message || `请求失败 (${res.status})`)
  }
  return data as T
}

export async function setupAdminPassword(password: string): Promise<string> {
  const res = await request<{ token: string }>('/api/auth/setup', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ password }),
  })
  setAdminToken(res.token)
  return res.token
}

export async function loginAdmin(password: string): Promise<string> {
  const res = await request<{ token: string }>('/api/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ password }),
  })
  setAdminToken(res.token)
  return res.token
}

export async function changeAdminPassword(
  oldPassword: string,
  newPassword: string
): Promise<string> {
  const res = await request<{ token: string }>('/api/auth/change-password', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ oldPassword, newPassword }),
  })
  setAdminToken(res.token)
  return res.token
}

export async function checkAdminAuth(): Promise<{
  initialized: boolean
  authenticated: boolean
}> {
  try {
    const res = await request<{ initialized: boolean; authenticated: boolean }>('/api/auth/check')
    if (!res.authenticated) clearAdminToken()
    return {
      initialized: Boolean(res.initialized),
      authenticated: Boolean(res.authenticated),
    }
  } catch {
    return { initialized: true, authenticated: false }
  }
}

export async function logoutAdmin(): Promise<void> {
  try {
    await request('/api/auth/logout', { method: 'POST' })
  } catch {
    // ignore
  } finally {
    clearAdminToken()
  }
}

export async function fetchDevices(): Promise<DeviceConfig[]> {
  const res = await request<{ devices: DeviceConfig[] }>('/api/devices')
  return res.devices || []
}

export async function fetchDevice(code: string, autoRegister = false): Promise<DeviceConfig> {
  const qs = autoRegister ? '?autoRegister=1' : '?heartbeat=1'
  const res = await request<{ device: DeviceConfig }>(
    `/api/devices/${encodeURIComponent(code)}${qs}`
  )
  return res.device
}

export async function createDevice(payload: Partial<DeviceConfig>): Promise<DeviceConfig> {
  const res = await request<{ device: DeviceConfig }>('/api/devices', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  })
  return res.device
}

export async function saveDevice(
  code: string,
  payload: Partial<DeviceConfig>
): Promise<DeviceConfig> {
  const res = await request<{ device: DeviceConfig }>(`/api/devices/${encodeURIComponent(code)}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  })
  return res.device
}

export async function removeDevice(code: string): Promise<void> {
  await request(`/api/devices/${encodeURIComponent(code)}`, { method: 'DELETE' })
}

export async function reloadDevice(code: string): Promise<DeviceConfig> {
  const res = await request<{ device: DeviceConfig }>(
    `/api/devices/${encodeURIComponent(code)}/reload`,
    { method: 'POST' }
  )
  return res.device
}

export async function resetDevice(
  code: string,
  defaultItem?: PlayItem | null
): Promise<DeviceConfig> {
  const res = await request<{ device: DeviceConfig }>(
    `/api/devices/${encodeURIComponent(code)}/reset`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(defaultItem !== undefined ? { defaultItem } : {}),
    }
  )
  return res.device
}

export async function batchOperateDevices(payload: {
  codes: string[]
  action: 'setItems' | 'reset' | 'setOverride' | 'clearOverride' | 'setMarquee' | 'reload'
  items?: BatchPlayItem[]
  overrideItem?: PlayItem | null
  overrideExpireAt?: string | null
  marqueeText?: string
}): Promise<{ count: number; devices: DeviceConfig[] }> {
  return request('/api/devices/batch', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  })
}

export async function uploadMediaFile(file: File): Promise<{ url: string; filename: string }> {
  const form = new FormData()
  form.append('file', file)
  return request('/api/upload', {
    method: 'POST',
    body: form,
  })
}

export async function fetchSettings(): Promise<SystemSettings> {
  const res = await request<{ settings: SystemSettings }>('/api/settings')
  return res.settings || { brandLogo: '', brandLogoBg: true }
}

export async function saveSettings(patch: Partial<SystemSettings>): Promise<SystemSettings> {
  const res = await request<{ settings: SystemSettings }>('/api/settings', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(patch),
  })
  return res.settings || { brandLogo: '', brandLogoBg: true }
}

export async function checkSystemUpdate(): Promise<UpdateCheckResult> {
  return request<UpdateCheckResult>('/api/system/check-update')
}
