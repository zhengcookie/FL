import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

interface GuardState {
  status: 'idle' | 'loading' | 'authenticated' | 'unauthenticated' | 'error'
  profile: { role: string } | null
  capabilities: string[]
  capabilityStatus: 'idle' | 'loading' | 'ready' | 'error'
  bootstrap: () => Promise<void>
  loadCapabilities: () => Promise<void>
  clear: () => void
}

const mocks = vi.hoisted(() => ({ state: null as GuardState | null }))

vi.mock('@/stores/auth-store', () => ({
  useAuthStore: {
    getState: () => mocks.state as GuardState,
  },
}))

import { guardAuthenticated } from './auth-guards'
import type { RouterContext } from './router-context'

function makeState(overrides: Partial<GuardState> = {}): GuardState {
  return {
    status: 'idle',
    profile: null,
    capabilities: [],
    capabilityStatus: 'idle',
    bootstrap: vi.fn(async () => {}),
    loadCapabilities: vi.fn(async () => {}),
    clear: vi.fn(),
    ...overrides,
  }
}

function context(workspace: RouterContext['workspace']): RouterContext {
  return { workspace, queryClient: {} as RouterContext['queryClient'] }
}

async function redirectHref(promise: Promise<unknown>): Promise<string> {
  try {
    await promise
  } catch (error) {
    const options = (error as { options?: { href?: unknown } })?.options
    if (options && typeof options.href === 'string') return options.href
    throw error
  }
  throw new Error('expected guard to redirect')
}

beforeEach(() => {
  mocks.state = null
})

afterEach(() => {
  vi.restoreAllMocks()
})

describe('guardAuthenticated failure paths', () => {
  it('redirects an unauthenticated visitor to login with the current path', async () => {
    mocks.state = makeState({ status: 'unauthenticated' })

    const href = await redirectHref(
      guardAuthenticated({ location: { href: '/admin/users?page=2' }, context: context('admin') })
    )

    expect(href).toBe('/login?redirect=%2Fadmin%2Fusers%3Fpage%3D2')
    expect(mocks.state.clear).not.toHaveBeenCalled()
  })

  it('clears state and redirects with reason=role when the profile role does not match the workspace', async () => {
    mocks.state = makeState({
      status: 'authenticated',
      profile: { role: 'tutor' },
      capabilityStatus: 'ready',
    })

    const href = await redirectHref(
      guardAuthenticated({ location: { href: '/admin/dashboard' }, context: context('admin') })
    )

    expect(href).toBe('/login?redirect=%2Fadmin%2Fdashboard&reason=role')
    expect(mocks.state.clear).toHaveBeenCalledTimes(1)
  })

  it('redirects to the first reachable page when the capability for the page is missing', async () => {
    mocks.state = makeState({
      status: 'authenticated',
      profile: { role: 'admin' },
      capabilities: ['audit.read'],
      capabilityStatus: 'idle',
      loadCapabilities: vi.fn(async () => {
        if (mocks.state) mocks.state = { ...mocks.state, capabilityStatus: 'ready', capabilities: ['audit.read'] }
      }),
    })

    const href = await redirectHref(
      guardAuthenticated({ location: { href: '/admin/hrwai-users' }, context: context('admin') })
    )

    expect(mocks.state.loadCapabilities).toHaveBeenCalledTimes(1)
    expect(href).toBe('/admin/audit-logs')
    expect(mocks.state.clear).not.toHaveBeenCalled()
  })

  it('redirects to the workspace no-access page when no page is reachable', async () => {
    mocks.state = makeState({
      status: 'authenticated',
      profile: { role: 'admin' },
      capabilities: [],
      capabilityStatus: 'ready',
    })

    const href = await redirectHref(
      guardAuthenticated({ location: { href: '/admin/hrwai-users' }, context: context('admin') })
    )

    expect(href).toBe('/admin/no-access')
  })

  it('does not misjudge a capability load failure as no permission', async () => {
    mocks.state = makeState({
      status: 'authenticated',
      profile: { role: 'admin' },
      capabilities: [],
      capabilityStatus: 'idle',
      loadCapabilities: vi.fn(async () => {
        if (mocks.state) mocks.state = { ...mocks.state, capabilityStatus: 'error', capabilities: [] }
      }),
    })

    await expect(
      guardAuthenticated({ location: { href: '/admin/hrwai-users' }, context: context('admin') })
    ).resolves.toBeUndefined()
    expect(mocks.state.loadCapabilities).toHaveBeenCalledTimes(1)
    expect(mocks.state.clear).not.toHaveBeenCalled()
  })
})
