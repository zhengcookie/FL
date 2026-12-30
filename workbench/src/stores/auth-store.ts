import { create } from 'zustand'
import { authApi } from '@/api/auth'
import { adminApi } from '@/api/admin'
import { tutorApi } from '@/api/tutor'
import type { ProfileDTO } from '@/api/generated/auth'
import { capabilityHeld, isDynamicRole, staticCapabilitiesFor } from '@/lib/capability'
import { clearLocalSession, getToken, removeLegacyRefreshToken, setToken } from '@/lib/session'
import type { Workspace } from '@/lib/workspace'
import { expectedRoleOf } from '@/lib/workspace'
import { queryClient } from '@/app/query-client'

export type AuthStatus = 'idle' | 'loading' | 'authenticated' | 'unauthenticated' | 'error'
export type CapabilityStatus = 'idle' | 'loading' | 'ready' | 'error'

interface AuthState {
  status: AuthStatus
  profile: ProfileDTO | null
  capabilities: string[]
  capabilityStatus: CapabilityStatus
  capabilityError: string | null
  authError: string | null
  bootstrap: (force?: boolean) => Promise<void>
  retryBootstrap: () => Promise<void>
  login: (workspace: Workspace, username: string, password: string) => Promise<void>
  logout: () => Promise<void>
  refreshProfile: () => Promise<void>
  loadCapabilities: () => Promise<void>
  clear: () => void
  handleSessionExpired: () => void
  hasCapability: (capability: Parameters<typeof capabilityHeld>[2]) => boolean
}

let bootstrapPromise: Promise<void> | null = null

function errorText(error: unknown, fallback: string): string {
  if (error && typeof error === 'object' && 'message' in error) {
    const message = (error as { message?: unknown }).message
    if (typeof message === 'string' && message) return message
  }
  return fallback
}

function cleanCapabilities(values: unknown): string[] {
  if (!Array.isArray(values)) return []
  return values.filter((value): value is string => typeof value === 'string')
}

function stripRefresh(profile: ProfileDTO): ProfileDTO {
  const copy = { ...profile } as ProfileDTO & { refresh_token?: string }
  delete copy.refresh_token
  return copy
}

async function fetchCapabilities(role: string | null | undefined): Promise<{ capabilities: string[]; error: string | null }> {
  if (!role) return { capabilities: [], error: null }
  try {
    if (role === 'admin') {
      const data = await adminApi.fetchMyCapabilities()
      return { capabilities: cleanCapabilities(data.capabilities), error: null }
    }
    if (role === 'tutor') {
      const data = await tutorApi.fetchMyCapabilities()
      return { capabilities: cleanCapabilities(data.capabilities), error: null }
    }
    return { capabilities: staticCapabilitiesFor(role), error: null }
  } catch (error) {
    return { capabilities: [], error: errorText(error, '权限加载失败，请稍后重试') }
  }
}

export const useAuthStore = create<AuthState>()((set, get) => ({
  status: 'idle',
  profile: null,
  capabilities: [],
  capabilityStatus: 'idle',
  capabilityError: null,
  authError: null,

  async bootstrap(force = false) {
    if (bootstrapPromise && !force) return bootstrapPromise
    if (!force && get().status === 'authenticated' && get().profile) return
    set({ status: 'loading', authError: null })
    bootstrapPromise = (async () => {
      removeLegacyRefreshToken()
      try {
        const profile = stripRefresh(await authApi.getUserInfo({ headers: { 'X-Silent': '1' } }))
        if (!profile) throw new Error('未获取到登录信息')
        const roleChanged = get().profile && (get().profile?.user_id !== profile.user_id || get().profile?.role !== profile.role)
        if (roleChanged) queryClient.clear()
        set({ profile, status: 'authenticated', authError: null })
        await get().loadCapabilities()
      } catch (error) {
        const status = (error as { response?: { status?: number } })?.response?.status
        if (status === 401 || status === 403) {
          clearLocalSession()
          set({ profile: null, capabilities: [], capabilityStatus: 'idle', status: 'unauthenticated', authError: null })
          return
        }
        if (!getToken()) {
          set({ profile: null, capabilities: [], capabilityStatus: 'idle', status: 'unauthenticated', authError: null })
          return
        }
        set({ status: 'error', authError: errorText(error, '无法连接服务器，请稍后重试') })
      } finally {
        bootstrapPromise = null
      }
    })()
    return bootstrapPromise
  },

  async retryBootstrap() {
    set({ authError: null })
    await get().bootstrap(true)
  },

  async login(workspace, username, password) {
    const login = workspace === 'admin' ? authApi.adminLogin : workspace === 'tutor' ? authApi.tutorLogin : authApi.recruiterLogin
    const result = await login({ username, password })
    if (!result?.token) throw new Error('登录响应中缺少访问令牌')
    setToken(result.token)
    try {
      const profile = stripRefresh(await authApi.getUserInfo({ headers: { 'X-Silent': '1' } }))
      if (!profile) throw new Error('未获取到登录信息')
      queryClient.clear()
      set({ profile, status: 'authenticated', authError: null, capabilityStatus: 'idle', capabilityError: null, capabilities: [] })
      await get().loadCapabilities()
    } catch (error) {
      clearLocalSession()
      set({ profile: null, status: 'unauthenticated', capabilities: [], capabilityStatus: 'idle', capabilityError: null })
      throw error
    }
  },

  async logout() {
    try {
      await authApi.logout()
    } catch {
      // 本地登录态必须清除；服务端吊销失败不阻止用户退出。
    }
    get().clear()
  },

  async refreshProfile() {
    try {
      const profile = stripRefresh(await authApi.getUserInfo({ headers: { 'X-Silent': '1' } }))
      if (profile) set({ profile })
    } catch {
      // 资料刷新失败不改变会话状态。
    }
  },

  async loadCapabilities() {
    const profile = get().profile
    if (!profile) return
    if (!isDynamicRole(profile.role)) {
      set({ capabilities: staticCapabilitiesFor(profile.role), capabilityStatus: 'ready', capabilityError: null })
      return
    }
    set({ capabilityStatus: 'loading', capabilityError: null })
    const result = await fetchCapabilities(profile.role)
    set({
      capabilities: result.capabilities,
      capabilityStatus: result.error ? 'error' : 'ready',
      capabilityError: result.error,
    })
  },

  clear() {
    clearLocalSession()
    queryClient.clear()
    set({ status: 'unauthenticated', profile: null, capabilities: [], capabilityStatus: 'idle', capabilityError: null, authError: null })
  },

  handleSessionExpired() {
    get().clear()
  },

  hasCapability(capability) {
    const { profile, capabilities } = get()
    return capabilityHeld(profile?.role, capabilities, capability)
  },
}))

export function expectedRoleMatches(workspace: Workspace, profile: ProfileDTO | null): boolean {
  return Boolean(profile && profile.role === expectedRoleOf(workspace))
}
