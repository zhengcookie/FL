// TrainingLayout 布局级搜索入口 + ⌘/Ctrl+K（#984）。
//
// 隔离账号与通知组件，
// 断言的是「入口存在且可达」与「快捷键触发同一动作」两件行为。
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'

const h = vi.hoisted(() => ({
  route: { path: '/training/courses', params: {} as Record<string, unknown>, name: 'CourseList' },
  push: vi.fn()
}))

vi.mock('vue-router', () => ({
  useRoute: () => h.route,
  useRouter: () => ({ push: h.push })
}))
vi.mock('@/stores/course', () => ({
  useCourseStore: () => ({ loadCourse: vi.fn(), chapters: [] })
}))
vi.mock('@/stores/auth', () => ({
  useAuthStore: () => ({ userInfo: { username: '学员', role: 'hrwai_user' }, capabilities: [], isLoggedIn: true })
}))

import { epLite } from '@/test/element-lite'
import TrainingLayout from '../TrainingLayout.vue'

function mountLayout() {
  return mount(TrainingLayout, {
    global: {
      plugins: [epLite()],
      stubs: {
        RouterLink: { props: ['to'], template: '<a :data-name="to.name"><slot /></a>' },
        RouterView: true,
        ElPopover: { template: '<div><slot name="reference" /><slot /></div>' },
        ThemeToggle: true,
        NotificationPanel: true
      }
    }
  })
}

let wrapper: ReturnType<typeof mountLayout> | null = null

beforeEach(() => {
  h.route.path = '/training/courses'
  h.push.mockClear()
})

// 每个用例都挂载真实组件（含 window 监听）：用例间必须卸载，否则上一个用例的监听会漏到下一个
// （「卸载后不再响应快捷键」这条会因此假失败）。
afterEach(() => {
  wrapper?.unmount()
  wrapper = null
})

describe('TrainingLayout 搜索入口', () => {
  it('顶栏保留主要频道和个人菜单，真题及外链可达', async () => {
    const w = (wrapper = mountLayout())
    const nav = w.get('nav[aria-label="主导航"]')
    expect(nav.findAll('a').map(a => a.text())).toEqual(['首页', '课程', '资料', '刷题', '考试', '社区', '求职'])
    expect(nav.get('[aria-current="page"]').text()).toBe('课程')
    const trigger = w.get('[aria-label="个人中心"]')
    await trigger.trigger('keydown', { key: 'ArrowDown' })
    expect(trigger.attributes('aria-expanded')).toBe('true')
    expect(w.get('[data-name="RealExamPapers"]').text()).toBe('真题练习')
    expect(w.findAll('[data-name="StudentProfile"]').map(link => link.text())).toEqual(['个人资料', '账号设置'])
    expect(w.get('[data-name="StudentHelpCenter"]').text()).toBe('帮助中心')
    expect(w.findAll('a[target="_blank"]')).toHaveLength(2)
    await trigger.trigger('keydown', { key: 'Escape' })
    expect(trigger.attributes('aria-expanded')).toBe('false')
  })

  it('顶栏渲染搜索入口，点击跳搜索页并带 focus=1', async () => {
    const w = (wrapper = mountLayout())
    const btn = w.findAll('button').find((b) => b.text().includes('搜索'))
    expect(btn).toBeTruthy()
    await btn!.trigger('click')
    expect(h.push).toHaveBeenCalledWith({ name: 'StudentSearch', query: { focus: '1' } })
  })

  it('⌘/Ctrl+K 走同一动作', async () => {
    wrapper = mountLayout()
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', ctrlKey: true }))
    expect(h.push).toHaveBeenCalledWith({ name: 'StudentSearch', query: { focus: '1' } })
  })

  it('已在搜索页时只发聚焦事件，不重复导航', async () => {
    h.route.path = '/training/search'
    wrapper = mountLayout()
    const spy = vi.fn()
    window.addEventListener('focus-global-search', spy)
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', metaKey: true }))
    expect(spy).toHaveBeenCalled()
    expect(h.push).not.toHaveBeenCalled()
    window.removeEventListener('focus-global-search', spy)
  })

  it('输入框内按 Ctrl+K 不劫持（编辑器/浏览器既有绑定）', async () => {
    wrapper = mountLayout()
    const input = document.createElement('input')
    document.body.appendChild(input)
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', ctrlKey: true, bubbles: true }))
    expect(h.push).not.toHaveBeenCalled()
    input.remove()
  })

  it('卸载后摘掉快捷键监听（布局切换不留残留）', async () => {
    const w = (wrapper = mountLayout())
    w.unmount()
    wrapper = null
    h.push.mockClear()
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', ctrlKey: true }))
    expect(h.push).not.toHaveBeenCalled()
  })
})
