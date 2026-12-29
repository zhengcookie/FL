import { onBeforeUnmount, ref, watch, type Ref } from 'vue'
import { useAuthStore } from '@/stores/auth'

interface Marker { index: number; fraction: number }
export function useReadingPosition(view: Ref<HTMLElement | null>, chapter: () => number, content: () => string) {
  const auth = useAuthStore()
  const headings = ref<{ title: string; depth: number }[]>([])
  const current = ref(-1)
  const progress = ref(0)
  let latest: Marker | undefined
  let key = ''
  let elements: HTMLElement[] = []
  let titles: HTMLElement[] = []
  let body: HTMLElement | null = null
  let timer: ReturnType<typeof setTimeout> | undefined
  let observer: ResizeObserver | undefined

  function save() {
    clearTimeout(timer)
    if (!key || !latest) return
    try { localStorage.setItem(key, JSON.stringify(latest)) } catch { return }
  }

  function restore() {
    const pane = view.value
    if (!pane || !latest) return
    const block = elements[latest.index]
    if (!block) return
    const top = block.getBoundingClientRect().top - pane.getBoundingClientRect().top
    pane.scrollTop += top + latest.fraction * block.offsetHeight - 24
  }

  function firstAfter(nodes: HTMLElement[], edge: 'top' | 'bottom', y: number) {
    let lo = 0
    let hi = nodes.length
    while (lo < hi) {
      const mid = (lo + hi) >>> 1
      if (nodes[mid]!.getBoundingClientRect()[edge] <= y) lo = mid + 1
      else hi = mid
    }
    return lo
  }

  function measure() {
    const pane = view.value
    if (!pane || !body) return
    const top = pane.getBoundingClientRect().top
    const rect = body.getBoundingClientRect()
    const distance = rect.height - pane.clientHeight
    progress.value = distance <= 0 ? 100 : Math.round(100 * Math.min(1, Math.max(0, (top - rect.top) / distance)))
    current.value = firstAfter(titles, 'top', top + 32) - 1
    const index = firstAfter(elements, 'bottom', top + 24)
    const block = elements[index]
    if (block) {
      latest = pane.scrollTop <= 1 ? { index: -1, fraction: 0 } : {
        index, fraction: (top + 24 - block.getBoundingClientRect().top) / Math.max(1, block.offsetHeight)
      }
    }
  }

  function track() {
    if (!body) return
    measure()
    clearTimeout(timer)
    timer = setTimeout(save, 350)
  }

  function jump(index: number) {
    titles[index]?.scrollIntoView({ block: 'start' })
    track()
  }

  watch([view, chapter, content], () => {
    save()
    observer?.disconnect()
    latest = undefined
    headings.value = []
    current.value = -1
    progress.value = 0
    body = view.value?.querySelector<HTMLElement>('.markdown-body') ?? null
    if (!body || !content()) return
    const user = auth.userInfo.user_id ?? auth.userInfo.uid
    key = user ? 'reading:' + user + ':' + chapter() : ''
    elements = Array.from(body.querySelectorAll<HTMLElement>(':scope > *'))
    titles = Array.from(body.querySelectorAll<HTMLElement>('h1,h2,h3,h4,h5,h6'))
    headings.value = titles.map(el => ({ title: el.textContent || '', depth: Number(el.tagName[1]) }))
    try {
      const saved = JSON.parse(localStorage.getItem(key) || 'null')
      if (Number.isInteger(saved?.index) && Number.isFinite(saved?.fraction)) latest = saved
    } catch { latest = undefined }
    restore()
    measure()
    if (typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(() => { restore(); measure() })
      observer.observe(body)
    }
  }, { flush: 'post', immediate: true })
  window.addEventListener('pagehide', save)
  onBeforeUnmount(() => {
    window.removeEventListener('pagehide', save)
    save()
    observer?.disconnect()
  })
  return { headings, current, progress, track, jump }
}
