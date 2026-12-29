import type { Router } from 'vue-router'
import { href } from '@/config/pages'
import { buildSubdomainUrl } from '@/utils/subdomain'

type Origin = { school?: string; list?: string; y?: number }
const prefix = 'learning:entry:'
export function saveEntry(origin: Origin, key = Date.now().toString(36)) {
  try { sessionStorage.setItem(prefix + key, JSON.stringify(origin)) } catch { return undefined }
  return key
}

export function readEntry(key: unknown): Origin {
  if (typeof key !== 'string' || !/^[a-z0-9]{1,16}$/.test(key)) return {}
  try { return JSON.parse(sessionStorage.getItem(prefix + key) || '{}') ?? {} } catch { return {} }
}

export function schoolTarget(path: string) {
  if (!/^\/(courses|video|illustrated)(?:\?[^#]*)?$/.test(path)) path = '/courses'
  const base = buildSubdomainUrl('main', '/')
  const local = /^(?:training\.)?(localhost|127\.0\.1)$/.test(location.hostname)
  const target = new URL(local && location.port ? 'http://127.0.0.1:18090' : base)
  const source = new URL(path, target)
  target.pathname = source.pathname
  target.search = source.search
  target.hash = 'resume'
  return target.href
}

export function returnFromLearning(router: Router, key: unknown) {
  const { school, list, y } = readEntry(key)
  if (typeof school === 'string') {
    location.assign(schoolTarget(school))
    return
  }
  const destination = href('CourseList')
  const query = typeof list === 'string' ? router.resolve(list).query : {}
  void router.push({ ...destination, query, state: { listScroll: Number(y) || 0 } })
}
