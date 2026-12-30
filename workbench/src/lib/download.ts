export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = filename
  document.body.appendChild(anchor)
  anchor.click()
  anchor.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export function filenameFromDisposition(header: string | string[] | undefined, fallback: string): string {
  const raw = Array.isArray(header) ? header[0] : header
  if (!raw) return fallback
  const star = /filename\*=UTF-8''([^;]+)/i.exec(raw)
  if (star?.[1]) {
    try { return decodeURIComponent(star[1]) } catch { return fallback }
  }
  const plain = /filename="?([^";]+)"?/i.exec(raw)
  return plain?.[1] ? plain[1] : fallback
}
