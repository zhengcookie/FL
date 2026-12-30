export const TOKEN_KEY = 'token'
export const REFRESH_TOKEN_KEY = 'refresh_token'
export const SESSION_EXPIRED_EVENT = 'workbench:session-expired'

function storageAvailable(): boolean {
  try {
    return typeof window !== 'undefined' && Boolean(window.localStorage)
  } catch {
    return false
  }
}

export function getToken(): string | null {
  if (!storageAvailable()) return null
  return window.localStorage.getItem(TOKEN_KEY)
}

export function setToken(token: string): void {
  if (!storageAvailable()) return
  window.localStorage.setItem(TOKEN_KEY, token)
}

export function removeToken(): void {
  if (!storageAvailable()) return
  window.localStorage.removeItem(TOKEN_KEY)
}

export function clearLocalSession(): void {
  if (!storageAvailable()) return
  window.localStorage.removeItem(TOKEN_KEY)
  window.localStorage.removeItem(REFRESH_TOKEN_KEY)
  window.localStorage.removeItem('userInfo')
}

/** 旧版曾把 refresh 写入 localStorage，浏览器端现在只走 httpOnly Cookie。 */
export function removeLegacyRefreshToken(): void {
  if (!storageAvailable()) return
  window.localStorage.removeItem(REFRESH_TOKEN_KEY)
}

/** 读取 URL 上的跨子域一次性 auth_token，写入并立即从地址栏移除。 */
export function consumeAuthTokenFromUrl(): boolean {
  if (typeof window === 'undefined') return false
  try {
    const url = new URL(window.location.href)
    const token = url.searchParams.get('auth_token')
    if (!token) return false
    setToken(token)
    url.searchParams.delete('auth_token')
    window.history.replaceState(window.history.state, document.title, url.pathname + url.search + url.hash)
    return true
  } catch {
    return false
  }
}
