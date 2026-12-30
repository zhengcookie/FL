import type { IconName } from '@/icons/registry'
import type { Component } from 'vue'
import type { AuthzCapability } from './authz'
import type { RouteName } from './pages'
import {
  navGroups,
  navPages,
  externalNavItems,
  type PageDescriptor,
  type Workspace
} from './pages'

export interface NavItem {
  key: string
  label: string
  /** 目标路由的 name（页面描述符表派生的 RouteName union，而非硬编码字符串）。 */
  routeName?: RouteName
  /**
   * 除 `routeName` 外，还应让本项高亮的路由 name。
   *
   * 用于「列表页 → 详情页」这类**详情页没有独立导航项**的场景：
   * ForumPage → ForumDetail、CourseList → ChapterView。
   * 不配的话，进入详情后侧栏整条（含父分组）都不高亮。
   */
  activeRouteNames?: readonly RouteName[]
  /** 目标路由需要的动态参数（如章节页 ChapterView 需要 courseId/chapterId）。 */
  routeParams?: Record<string, string | number>
  icon?: IconName | Component
  children?: NavItem[]
  /** 外链地址（用于内容精选等跨子域跳转） */
  externalUrl?: string
  /**
   * 该项的可见性判据（来自页面描述符的 capability，ADR-0047 §2）。
   *
   * 消费面必须经 filterNavByCapability 过滤：直接渲染未过滤的导航会让「没有权限的菜单项」
   * 留在侧栏里（点进去才 403）。
   */
  capability?: AuthzCapability
}

type RouteParamsLike = Record<string, string | string[] | undefined>

/**
 * 判断当前路由是否命中某个导航项。
 *
 * 匹配规则：
 * 1. `routeName` 精确相等，或命中 `activeRouteNames` 中任一名字；
 * 2. 若声明了 `routeParams`，需再逐个比对 params —— 避免同名路由（如不同课程的
 *    章节页）被一起点亮。
 */
export function isNavRouteActive(
  item: NavItem,
  routeName: unknown,
  routeParams?: RouteParamsLike
): boolean {
  if (!item.routeName) return false

  const names = [item.routeName, ...(item.activeRouteNames ?? [])].map(String)
  if (!names.includes(String(routeName ?? ''))) return false

  if (item.routeParams) {
    for (const [k, v] of Object.entries(item.routeParams)) {
      const actual = routeParams?.[k]
      const actualValue = Array.isArray(actual) ? actual[0] : actual
      if (String(actualValue ?? '') !== String(v)) return false
    }
  }
  return true
}

// ===== 导航树由页面描述符派生（ADR-0047 §2 / spec #930）=====
// 分组标签与图标来自 navGroups，叶子项来自 pages 的 nav 字段。侧栏不再各自维护菜单清单。

/** 描述符 → 导航项（key 用路由名，外链项见 externalNavItems）。 */
function toNavItem(page: PageDescriptor): NavItem {
  const nav = page.nav!
  return {
    key: page.name,
    label: nav.label,
    routeName: page.name,
    activeRouteNames: nav.activeRouteNames,
    routeParams: nav.routeParams,
    icon: nav.icon,
    capability: page.capability
  }
}

/** 组内装配：先放顶层项，再把声明了 parent 的项挂到父项之下（父项缺失时降级为顶层，避免静默丢项）。 */
function buildGroupChildren(entries: PageDescriptor[], workspace: Workspace, group: string): NavItem[] {
  const out: NavItem[] = []
  const byName = new Map<RouteName, NavItem>()
  for (const page of entries.filter(e => !e.nav!.parent)) {
    const item = toNavItem(page)
    byName.set(page.name, item)
    out.push(item)
  }
  for (const page of entries.filter(e => !!e.nav!.parent)) {
    const parent = byName.get(page.nav!.parent!)
    if (!parent) {
      out.push(toNavItem(page))
      continue
    }
    parent.children = [...(parent.children ?? []), toNavItem(page)]
  }
  for (const ext of externalNavItems[workspace] ?? []) {
    if (ext.group !== group) continue
    out.push({ key: ext.key, label: ext.label, icon: ext.icon, externalUrl: ext.externalUrl })
  }
  return out
}

/** 派生某工作区的导航树（按 nav.order 排序；分组工作区按 navGroups 组装）。 */
export function buildNavigation(workspace: Workspace): NavItem[] {
  const entries = navPages(workspace)
  const groups = navGroups[workspace]
  if (!groups) {
    return entries
      .filter(e => !e.nav!.parent)
      .slice()
      .sort((a, b) => (a.nav!.order ?? 0) - (b.nav!.order ?? 0))
      .map(toNavItem)
  }
  return groups.flatMap(group => {
    const inGroup = entries
      .filter(e => e.nav!.group === group.key)
      .sort((a, b) => (a.nav!.order ?? 0) - (b.nav!.order ?? 0))
    const children = buildGroupChildren(inGroup, workspace, group.key)
    if (group.standalone || children.length === 0) return children
    return [{ key: group.key, label: group.label, icon: group.icon, children }]
  })
}

export const studentNav: NavItem[] = buildNavigation("training")

export const roleNavigation: Record<string, NavItem[]> = {
  student: studentNav
}

/**
 * 按能力过滤导航树（#1618 段1）：递归丢弃判据不满足的叶子，并丢弃因此变空的分组。
 *
 * 判据由调用方以 `holds` 注入，而不是在这里读 store：本模块在**装载期**派生导航树，
 * 把能力集固化进模块状态会让「登录后拉到的能力集」永远晚一步；判据本身单点在
 * `utils/authzRuntime.holdsCapability`（动态角色读运行时集合、静态角色读生成的能力表）。
 */
export function filterNavByCapability(
  items: NavItem[],
  holds: (capability: AuthzCapability) => boolean
): NavItem[] {
  const out: NavItem[] = []
  for (const item of items) {
    if (item.capability && !holds(item.capability)) continue
    if (item.children?.length) {
      const children = filterNavByCapability(item.children, holds)
      if (children.length === 0) continue
      out.push({ ...item, children })
      continue
    }
    out.push(item)
  }
  return out
}

// ===== 侧栏分组判定（纯函数；ADR-0047 §2 / spec #930 决策 6）=====

/** 分组展开态：默认展开，只有显式为 false 才收起（与组件原语义逐字一致）。 */
export function isGroupExpanded(map: Record<string, boolean>, key: string): boolean {
  return map[key] !== false
}

/** 切换分组展开态：返回新对象（不原地修改，便于测试与响应式追踪）。 */
export function toggleGroupExpanded(
  map: Record<string, boolean>,
  key: string
): Record<string, boolean> {
  return { ...map, [key]: !isGroupExpanded(map, key) }
}

/** 该导航项是否「有落点」（可渲染成一行），还是只是一个分组标题。 */
export function isNavItemRenderable(item: NavItem): boolean {
  return !!(item.externalUrl || item.routeName)
}

/** 分组是否激活：任一子项（含二层）命中当前路由即点亮整条分组。 */
export function isGroupActive(
  item: NavItem,
  routeName: unknown,
  routeParams?: RouteParamsLike
): boolean {
  if (!item.children?.length) return false
  for (const child of item.children) {
    if (child.children?.length) {
      if (isNavRouteActive(child, routeName, routeParams)) return true
      for (const sub of child.children) {
        if (isNavRouteActive(sub, routeName, routeParams)) return true
      }
    } else if (isNavRouteActive(child, routeName, routeParams)) {
      return true
    }
  }
  return false
}