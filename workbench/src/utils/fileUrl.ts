export function resolveFileUrl(url: string | undefined | null): string {
  if (!url) return ''
  if (/^(https?:|blob:|data:)/.test(url)) return url
  const apiBase = import.meta.env.VITE_API_BASE_URL || '/api'
  const baseUrl = apiBase.replace(/\/api\/?$/, '').replace(/\/$/, '')
  const cleanUrl = url.startsWith('/') ? url : '/' + url
  return baseUrl + cleanUrl
}

export function fileNameFromUrl(url: string): string {
  try {
    const path = new URL(url, window.location.origin).pathname
    return decodeURIComponent(path.split('/').pop() || '文件')
  } catch {
    return '文件'
  }
}
