import { consumeAuthTokenFromUrl, getToken } from '@/lib/session'
import { buildHandoffUrl, resolveTargetFromPath, resolveWorkspaceFromHost, type Workspace } from '@/lib/workspace'

export interface BootDecision {
  workspace: Workspace | null
  redirectUrl: string | null
}

function legacyPath(pathname: string): string {
  if (pathname === '/tutor') return '/training/tutor'
  if (pathname.startsWith('/tutor/')) return '/training/tutor' + pathname.slice('/tutor'.length)
  return pathname
}

/** 在渲染前完成主机判定、一次性登录态交接与跨工作区跳转。 */
export function bootWorkbench(): BootDecision {
  if (typeof window === 'undefined') return { workspace: null, redirectUrl: null }
  const workspace = resolveWorkspaceFromHost(window.location.hostname)
  if (!workspace) return { workspace: null, redirectUrl: null }

  // 只有已知工作台主机才接收 URL 里的登录态。
  consumeAuthTokenFromUrl()

  const url = new URL(window.location.href)
  const pathname = legacyPath(url.pathname.replace(/\/+$/, '') || '/')
  if (pathname !== url.pathname && resolveTargetFromPath(pathname) === workspace) {
    return { workspace, redirectUrl: pathname + url.search + url.hash }
  }

  if (pathname === '/dashboard' || pathname === '/dashboard/') {
    return { workspace, redirectUrl: workspace === 'admin' ? '/admin' : workspace === 'tutor' ? '/training/tutor' : '/recruit' }
  }

  const target = resolveTargetFromPath(pathname)
  if (target && target !== workspace) {
    return { workspace, redirectUrl: buildHandoffUrl(target, pathname + url.search + url.hash, getToken()) }
  }

  return { workspace, redirectUrl: null }
}
