// 旧工作台入口兼容重定向（独立 workbench 应用上线后）。
//
// 管理端 `/admin*`、招聘端 `/recruit*`、导师端 `/training/tutor*`（以及旧的 `/tutor*`）
// 已迁到 workbench 应用。旧 Vue 仍可能在 training/ai 主机上被访问，遇到这些入口时由
// router 守卫做一次整页跳转：目标主机由既有子域名约定派生（admin / mentor / recruit），
// 路径保持同路径（`/admin` 的旧布局根映射到新工作台的仪表盘，`/tutor*` 映射到
// `/training/tutor*`）；登录态交接沿用 buildCrossDomainAuthUrl 的 auth_token 语义。
export type LegacyWorkbenchTarget = 'admin' | 'tutor' | 'recruit'

export interface LegacyWorkbenchRedirect {
  target: LegacyWorkbenchTarget
  path: string
}

/** 旧路径（含 query/hash）→ workbench 目标主机与同路径；不是旧工作台入口时返回 null。 */
export function legacyWorkbenchRedirect(fullPath: string): LegacyWorkbenchRedirect | null {
  if (typeof fullPath !== 'string' || !fullPath.startsWith('/')) return null
  const splitIndex = fullPath.search(/[?#]/)
  const path = splitIndex === -1 ? fullPath : fullPath.slice(0, splitIndex)
  const suffix = splitIndex === -1 ? '' : fullPath.slice(splitIndex)

  if (path === '/admin' || path === '/admin/') {
    return { target: 'admin', path: '/admin/dashboard' + suffix }
  }
  if (path.startsWith('/admin/')) return { target: 'admin', path: path + suffix }

  if (path === '/recruit' || path === '/recruit/' || path.startsWith('/recruit/')) {
    return { target: 'recruit', path: path + suffix }
  }

  if (path === '/training/tutor' || path.startsWith('/training/tutor/')) {
    return { target: 'tutor', path: path + suffix }
  }

  if (path === '/tutor' || path === '/tutor/') {
    return { target: 'tutor', path: '/training/tutor' + suffix }
  }
  if (path.startsWith('/tutor/')) {
    return { target: 'tutor', path: '/training/tutor' + path.slice('/tutor'.length) + suffix }
  }

  return null
}