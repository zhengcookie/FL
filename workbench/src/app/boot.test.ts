import { afterEach, describe, expect, it, vi } from 'vitest'
import { bootWorkbench } from './boot'
import { buildAppUrl, buildHandoffUrl, isPathInWorkspace, resolveTargetFromPath, resolveWorkspaceFromHost } from '@/lib/workspace'

function memoryStorage(): Storage {
  const store = new Map<string, string>()
  return {
    get length() {
      return store.size
    },
    clear() {
      store.clear()
    },
    getItem(key) {
      return store.has(key) ? store.get(key) ?? null : null
    },
    key(index) {
      return Array.from(store.keys())[index] ?? null
    },
    removeItem(key) {
      store.delete(key)
    },
    setItem(key, value) {
      store.set(String(key), String(value))
    },
  }
}

interface FakeLocation {
  href: string
  protocol: string
  hostname: string
  port: string
  pathname: string
  search: string
  hash: string
  origin: string
  host: string
}

function createFakeWindow(href: string) {
  const initial = new URL(href)
  const location: FakeLocation = {
    href: initial.href,
    protocol: initial.protocol,
    hostname: initial.hostname,
    port: initial.port,
    pathname: initial.pathname,
    search: initial.search,
    hash: initial.hash,
    origin: initial.origin,
    host: initial.host,
  }
  const history = {
    state: null as unknown,
    replaceState(state: unknown, _title: string, next?: string | URL | null) {
      const target = new URL(String(next ?? location.href), location.href)
      location.href = target.href
      location.protocol = target.protocol
      location.hostname = target.hostname
      location.port = target.port
      location.pathname = target.pathname
      location.search = target.search
      location.hash = target.hash
      location.origin = target.origin
      location.host = target.host
      history.state = state
    },
  }
  return { location, history, localStorage: memoryStorage() }
}

function useFakeWindow(href: string) {
  const fake = createFakeWindow(href)
  vi.stubGlobal('window', fake as unknown as Window)
  return fake
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('workspace host and path resolution', () => {
  it('maps admin/mentor/recruit hosts and rejects unknown hosts', () => {
    expect(resolveWorkspaceFromHost('admin.localhost')).toBe('admin')
    expect(resolveWorkspaceFromHost('mentor.localhost')).toBe('tutor')
    expect(resolveWorkspaceFromHost('recruit.localhost')).toBe('recruit')
    expect(resolveWorkspaceFromHost('admin.gdyidao.cn')).toBe('admin')
    expect(resolveWorkspaceFromHost('MENTOR.GDYIDAO.CN')).toBe('tutor')
    expect(resolveWorkspaceFromHost('recruit.gdyidao.cn')).toBe('recruit')
    expect(resolveWorkspaceFromHost('training.gdyidao.cn')).toBeNull()
    expect(resolveWorkspaceFromHost('example.com')).toBeNull()
    expect(resolveWorkspaceFromHost('evil-admin.gdyidao.cn')).toBeNull()
  })

  it('treats /training/tutor and /tutor as compatible tutor paths', () => {
    expect(resolveTargetFromPath('/training/tutor')).toBe('tutor')
    expect(resolveTargetFromPath('/training/tutor/courses')).toBe('tutor')
    expect(resolveTargetFromPath('/tutor')).toBe('tutor')
    expect(resolveTargetFromPath('/tutor/courses')).toBe('tutor')
    expect(isPathInWorkspace('tutor', '/training/tutor/courses')).toBe(true)
    expect(isPathInWorkspace('tutor', '/tutor/courses')).toBe(true)
  })
})

describe('bootWorkbench workspace handoff', () => {
  it('accepts auth_token on a known host and leaves same-workspace navigation token-free', () => {
    const fake = useFakeWindow('https://admin.gdyidao.cn/admin/users?auth_token=carried&tab=1')
    const decision = bootWorkbench()

    expect(decision).toEqual({ workspace: 'admin', redirectUrl: null })
    expect(fake.localStorage.getItem('token')).toBe('carried')
    expect(fake.location.search).toBe('?tab=1')
  })

  it('does not accept auth_token on an unknown host', () => {
    const fake = useFakeWindow('https://training.gdyidao.cn/training?auth_token=leak')
    fake.localStorage.setItem('token', 'existing')

    const decision = bootWorkbench()

    expect(decision).toEqual({ workspace: null, redirectUrl: null })
    expect(fake.localStorage.getItem('token')).toBe('existing')
    expect(fake.location.search).toContain('auth_token=leak')
  })

  it('normalizes legacy /tutor paths into /training/tutor without leaking the token', () => {
    const fake = useFakeWindow('https://mentor.gdyidao.cn/tutor/courses?auth_token=carried&tab=1#top')
    const decision = bootWorkbench()

    expect(decision).toEqual({ workspace: 'tutor', redirectUrl: '/training/tutor/courses?tab=1#top' })
    expect(decision.redirectUrl).not.toContain('auth_token')
    expect(fake.localStorage.getItem('token')).toBe('carried')
  })

  it('redirects /dashboard to the workspace home without token', () => {
    const fake = useFakeWindow('https://recruit.gdyidao.cn/dashboard')
    fake.localStorage.setItem('token', 'tok')

    expect(bootWorkbench()).toEqual({ workspace: 'recruit', redirectUrl: '/recruit' })
  })

  it('hands off to a known target host with auth_token when crossing workspaces', () => {
    const fake = useFakeWindow('https://admin.gdyidao.cn/recruit/jobs?page=2')
    fake.localStorage.setItem('token', 'handoff-token')

    expect(bootWorkbench()).toEqual({
      workspace: 'admin',
      redirectUrl: 'https://recruit.gdyidao.cn/recruit/jobs?page=2&auth_token=handoff-token',
    })
  })

  it('chains a carried auth_token into a cross-workspace handoff', () => {
    const fake = useFakeWindow('https://admin.gdyidao.cn/recruit/jobs?auth_token=carried')
    const decision = bootWorkbench()

    expect(decision.redirectUrl).toBe('https://recruit.gdyidao.cn/recruit/jobs?auth_token=carried')
    expect(fake.localStorage.getItem('token')).toBe('carried')
    expect(fake.location.search).toBe('')
  })

  it('does not hand off for paths that belong to no known target', () => {
    const fake = useFakeWindow('https://admin.gdyidao.cn/login')
    fake.localStorage.setItem('token', 'tok')

    expect(bootWorkbench()).toEqual({ workspace: 'admin', redirectUrl: null })
  })

  it('builds handoff URLs for known targets and omits auth_token without a token', () => {
    useFakeWindow('https://admin.gdyidao.cn/admin')

    expect(buildAppUrl('admin', '/admin')).toBe('https://admin.gdyidao.cn/admin')
    expect(buildHandoffUrl('recruit', '/recruit/jobs', 't')).toBe('https://recruit.gdyidao.cn/recruit/jobs?auth_token=t')
    expect(buildHandoffUrl('recruit', '/recruit/jobs', null)).toBe('https://recruit.gdyidao.cn/recruit/jobs')
    expect(buildHandoffUrl('tutor', '/training/tutor', 't')).toBe('https://mentor.gdyidao.cn/training/tutor?auth_token=t')
  })
})
