import { describe, it, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import AppSidebarItem from '../AppSidebarItem.vue'
import type { NavItem } from '@/config/navigation'

function item(over: Partial<NavItem> = {}): NavItem {
  return { key: 'k1', label: '课程中心', routeName: 'CourseList', ...over } as NavItem
}

function mk(props: Record<string, unknown>) {
  return mount(AppSidebarItem, {
    props: { item: item(), collapsed: false, active: false, level: 1, ...props },
    global: {
      mocks: { $router: { push: () => undefined }, $route: { name: 'CourseList', params: {}, path: '/x' } },
      stubs: { RouterLink: { props: ['to'], template: '<a><slot /></a>' }, ElIcon: true }
    }
  })
}

describe('侧栏导航行（AppSidebarItem）', () => {
  it('有 routeName → 渲染 router-link，标签文字与图标位都在', () => {
    const w = mk({})
    expect(w.find('a').exists()).toBe(true)
    expect(w.find('a').classes()).toContain('nav-item')
    expect(w.text()).toContain('课程中心')
    expect(w.find('.nav-item-icon').exists()).toBe(true)
  })

  it('externalUrl 优先于 routeName → 渲染普通 <a>，且带 noopener', () => {
    const w = mk({ item: item({ externalUrl: 'https://example.com', routeName: undefined }) })
    const a = w.find('a')
    expect(a.attributes('href')).toBe('https://example.com')
    expect(a.attributes('target')).toBe('_blank')
    expect(a.attributes('rel')).toBe('noopener')
  })

  it('外链行永远拿不到 active（高亮判据只属于路由行——双高亮故障的那一半）', () => {
    const w = mk({ item: item({ externalUrl: 'https://example.com' }), active: true })
    expect(w.find('a').classes()).not.toContain('active')
  })

  it('active=true 的路由行才带 active class', () => {
    expect(mk({ active: true }).find('a').classes()).toContain('active')
    expect(mk({ active: false }).find('a').classes()).not.toContain('active')
  })

  it('既无 routeName 又无 externalUrl：fallback 决定是占位行还是 router-link 兜底', () => {
    const inert = mk({ item: item({ routeName: undefined }), fallback: 'inert' })
    expect(inert.find('a').attributes('href')).toBe('#')
    const link = mk({ item: item({ routeName: undefined }), fallback: 'link' })
    expect(link.find('a').exists()).toBe(true)
    expect(link.find('a').attributes('href')).not.toBe('#')
  })
})
