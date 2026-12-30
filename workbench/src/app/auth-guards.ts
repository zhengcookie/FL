import { redirect } from '@tanstack/react-router'
import { capabilityHeld } from '@/lib/capability'
import { expectedRoleOf } from '@/lib/workspace'
import { findPageByPath, resolveLandingPath } from '@/config/pages'
import { useAuthStore } from '@/stores/auth-store'
import type { RouterContext } from './router-context'

function loginHref(redirectPath: string | undefined, reason?: 'role'): string {
  const query = new URLSearchParams()
  if (redirectPath) query.set('redirect', redirectPath)
  if (reason) query.set('reason', reason)
  return '/login' + (query.size ? '?' + query.toString() : '')
}

function cleanPath(path: string): string | undefined {
  if (!path || path === '/login' || path.startsWith('/login?')) return undefined
  return path
}

/** 登录页：本工作区已有合法会话时回首页；身份不符时保留登录表单让用户换账号。 */
export async function guardLogin({ context }: { context: RouterContext }) {
  await useAuthStore.getState().bootstrap()
  const state = useAuthStore.getState()
  if (state.status !== 'authenticated' || !state.profile) return
  if (state.profile.role !== expectedRoleOf(context.workspace)) return
  if (state.capabilityStatus === 'idle') await state.loadCapabilities()
  const after = useAuthStore.getState()
  if (after.capabilityStatus === 'ready') {
    throw redirect({ href: resolveLandingPath(context.workspace, after.profile?.role ?? '', after.capabilities) })
  }
  throw redirect({ href: '/' })
}

/** 受保护布局：认证、主机角色、能力位三步门禁。 */
export async function guardAuthenticated({ location, context }: { location: { href: string }; context: RouterContext }) {
  const initial = useAuthStore.getState()
  await initial.bootstrap()
  const state = useAuthStore.getState()
  const here = cleanPath(location.href)

  if (state.status === 'unauthenticated') {
    throw redirect({ href: loginHref(here) })
  }
  if (state.status === 'error' || !state.profile) return

  if (state.profile.role !== expectedRoleOf(context.workspace)) {
    state.clear()
    throw redirect({ href: loginHref(here, 'role') })
  }

  if (state.capabilityStatus === 'idle') {
    await state.loadCapabilities()
  }
  const after = useAuthStore.getState()
  if (after.capabilityStatus !== 'ready') return

  const page = findPageByPath(location.href)
  if (page && page.workspace !== context.workspace) {
    throw redirect({ href: loginHref(here, 'role') })
  }
  if (page && page.capability && !capabilityHeld(after.profile?.role, after.capabilities, page.capability)) {
    const landing = resolveLandingPath(context.workspace, after.profile?.role ?? '', after.capabilities)
    throw redirect({ href: landing })
  }
}

/** 根路径：认证后进入本工作区第一个可达页面。 */
export async function guardRoot({ context }: { context: RouterContext }) {
  await useAuthStore.getState().bootstrap()
  const state = useAuthStore.getState()
  if (state.status === 'unauthenticated') throw redirect({ href: loginHref('/') })
  if (state.status === 'error' || !state.profile) return
  if (state.profile.role !== expectedRoleOf(context.workspace)) {
    state.clear()
    throw redirect({ href: loginHref('/', 'role') })
  }
  if (state.capabilityStatus === 'idle') await state.loadCapabilities()
  const after = useAuthStore.getState()
  if (after.capabilityStatus !== 'ready') return
  const landing = resolveLandingPath(context.workspace, after.profile?.role ?? '', after.capabilities)
  if (landing !== '/') throw redirect({ href: landing })
}
