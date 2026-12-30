export type Workspace = 'admin' | 'tutor' | 'recruit'
export type AppTarget = Workspace | 'training' | 'ai'

export const WORKSPACES: readonly Workspace[] = ['admin', 'tutor', 'recruit']

export interface WorkspaceMeta {
  key: Workspace
  label: string
  role: 'admin' | 'tutor' | 'recruiter'
  hostPrefix: string
  pathPrefix: string
  homePath: string
  noAccessPath: string
}

export const WORKSPACE_META: Record<Workspace, WorkspaceMeta> = {
  admin: {
    key: 'admin',
    label: '管理工作台',
    role: 'admin',
    hostPrefix: 'admin',
    pathPrefix: '/admin',
    homePath: '/admin',
    noAccessPath: '/admin/no-access',
  },
  tutor: {
    key: 'tutor',
    label: '导师工作台',
    role: 'tutor',
    hostPrefix: 'mentor',
    pathPrefix: '/training/tutor',
    homePath: '/training/tutor',
    noAccessPath: '/training/tutor/no-access',
  },
  recruit: {
    key: 'recruit',
    label: '招聘工作台',
    role: 'recruiter',
    hostPrefix: 'recruit',
    pathPrefix: '/recruit',
    homePath: '/recruit',
    noAccessPath: '/recruit/no-access',
  },
}

const TARGET_PREFIX: Record<AppTarget, string> = {
  admin: 'admin',
  tutor: 'mentor',
  recruit: 'recruit',
  training: 'training',
  ai: 'ai',
}

const TARGET_ENV_KEY: Record<AppTarget, string> = {
  admin: 'VITE_ADMIN_URL',
  tutor: 'VITE_TUTOR_URL',
  recruit: 'VITE_RECRUIT_URL',
  training: 'VITE_TRAINING_URL',
  ai: 'VITE_AI_URL',
}

/** 当前主机对应的工作区（仅三个工作台子域名）。 */
export function resolveWorkspaceFromHost(hostname: string): Workspace | null {
  const host = hostname.toLowerCase()
  if (host === 'admin.localhost' || host.startsWith('admin.')) return 'admin'
  if (host === 'mentor.localhost' || host.startsWith('mentor.')) return 'tutor'
  if (host === 'recruit.localhost' || host.startsWith('recruit.')) return 'recruit'
  return null
}

/** 根据路径前缀判断它原本属于哪个应用；/login 等无前缀路径返回 null。 */
export function resolveTargetFromPath(pathname: string): AppTarget | null {
  const path = pathname.replace(/\/+$/, '') || '/'
  if (path === '/training/tutor' || path.startsWith('/training/tutor/') || path === '/tutor' || path.startsWith('/tutor/')) return 'tutor'
  if (path === '/admin' || path.startsWith('/admin/')) return 'admin'
  if (path === '/recruit' || path.startsWith('/recruit/')) return 'recruit'
  if (path === '/agents' || path.startsWith('/agents/')) return 'ai'
  if (path === '/training' || path.startsWith('/training/')) return 'training'
  return null
}

export function isWorkbenchTarget(target: AppTarget): target is Workspace {
  return target === 'admin' || target === 'tutor' || target === 'recruit'
}

export function expectedRoleOf(workspace: Workspace): 'admin' | 'tutor' | 'recruiter' {
  return WORKSPACE_META[workspace].role
}

function rootDomainOf(hostname: string): string {
  const host = hostname.toLowerCase()
  if (host === 'localhost' || /^\d+\.\d+\.\d+\.\d+$/.test(host)) return host
  const parts = host.split('.')
  // admin.localhost / mentor.localhost: root is localhost
  if (parts.length === 2 && parts[1] === 'localhost') return 'localhost'
  if (parts.length <= 2) return host
  return parts.slice(1).join('.')
}

function portSuffix(): string {
  return typeof window !== 'undefined' && window.location.port ? ':' + window.location.port : ''
}

function envUrlFor(target: AppTarget): string | undefined {
  const value = (import.meta.env as Record<string, string | undefined>)[TARGET_ENV_KEY[target]]
  return value && value !== 'undefined' ? value : undefined
}

/** 目标应用的绝对 URL；开发环境可用 VITE_*_URL 指定不同端口，生产按当前根域名派生。 */
export function buildAppUrl(target: AppTarget, path: string): string {
  const normalizedPath = path.startsWith('/') ? path : '/' + path
  const configured = envUrlFor(target)
  if (configured) {
    const base = configured.endsWith('/') ? configured.slice(0, -1) : configured
    return base + normalizedPath
  }
  if (typeof window === 'undefined') return normalizedPath
  const protocol = window.location.protocol || 'https:'
  const host = window.location.hostname.toLowerCase()
  const root = rootDomainOf(host)
  const prefix = TARGET_PREFIX[target]
  const hostname = root === 'localhost' || /^\d+\.\d+\.\d+\.\d+$/.test(root) ? root : prefix + '.' + root
  return protocol + '//' + hostname + portSuffix() + normalizedPath
}

/** 跨应用跳转时附带一次性登录态交接参数（仅同族已知主机）。 */
export function buildHandoffUrl(target: AppTarget, path: string, token: string | null): string {
  const url = buildAppUrl(target, path)
  if (!token) return url
  try {
    const parsed = new URL(url)
    parsed.searchParams.set('auth_token', token)
    return parsed.toString()
  } catch {
    return url
  }
}

export function isPathInWorkspace(workspace: Workspace, rawPath: string): boolean {
  const path = rawPath.split('?')[0].split('#')[0].replace(/\/+$/, '') || '/'
  const prefix = WORKSPACE_META[workspace].pathPrefix
  if (workspace === 'tutor') {
    return path === prefix || path.startsWith(prefix + '/') || path === '/tutor' || path.startsWith('/tutor/')
  }
  return path === prefix || path.startsWith(prefix + '/')
}

/** 仅接受与原工作区同域、同源、同路径前缀的回跳地址，防开放重定向。 */
export function sanitizeRedirect(workspace: Workspace, raw: string | undefined | null): string | null {
  if (!raw || typeof window === 'undefined') return null
  if (!raw.startsWith('/') || raw.startsWith('//') || raw.includes('\\')) return null
  try {
    const parsed = new URL(raw, window.location.origin)
    if (parsed.origin !== window.location.origin) return null
    if (!isPathInWorkspace(workspace, parsed.pathname)) return null
    return parsed.pathname + parsed.search + parsed.hash
  } catch {
    return null
  }
}

export function isLoginPath(pathname: string): boolean {
  return pathname === '/login' || pathname === '/login/'
}

export function normalizePath(pathname: string): string {
  const noQuery = pathname.split('?')[0].split('#')[0]
  return noQuery.replace(/\/+$/, '') || '/'
}
