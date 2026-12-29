import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { ElDropdown } from 'element-plus/es/components/dropdown/index.mjs'

const h = vi.hoisted(() => ({
  push: vi.fn(),
  confirm: vi.fn(),
  signOut: vi.fn(),
  setMode: vi.fn(),
  mode: 'system' as string,
  userInfo: {} as Record<string, unknown>,
  isLoggedIn: true
}))

vi.mock('vue-router', () => ({ useRouter: () => ({ push: h.push }) }))
vi.mock('@/stores/auth', () => ({
  useAuthStore: () => ({
    get userInfo() {
      return h.userInfo
    },
    get isLoggedIn() {
      return h.isLoggedIn
    },
    signOut: h.signOut
  })
}))
vi.mock('@/stores/theme', () => ({
  useThemeStore: () => ({
    get mode() {
      return h.mode
    },
    setMode: h.setMode
  })
}))
vi.mock('@/composables/useConfirm', () => ({ useConfirm: () => ({ confirm: h.confirm }) }))
vi.mock('@/config/pages', () => ({ href: (name: string) => ({ name }) }))

import { epLite } from '@/test/element-lite'
import AppTopBar from '../AppTopBar.vue'

function mountBar(collapsed = false) {
  return mount(AppTopBar, {
    props: { collapsed },
    // ThemeToggle 单独有 spec（三档外观 + setMode 命令）；这里 stub 掉，
    // 免得它内部的 el-dropdown 抢走 findComponent(ElDropdown) 的第一个命中
    global: { plugins: [epLite()], stubs: { NotificationPanel: true, ThemeToggle: true } }
  })
}

let wrapper: ReturnType<typeof mountBar> | null = null

beforeEach(() => {
  vi.clearAllMocks()
  h.mode = 'system'
  h.isLoggedIn = true
  h.userInfo = { username: '张师傅', role: 'hrwai_user' }
})

afterEach(() => {
  wrapper?.unmount()
  wrapper = null
})

describe('顶栏身份格', () => {
  it('无头像时用昵称首字母，有头像时渲染图片', () => {
    wrapper = mountBar()
    expect(wrapper.find('.topbar-avatar.is-fallback').text()).toBe('张')

    wrapper.unmount()
    h.userInfo = { username: '张师傅', role: 'hrwai_user', avatar_url: '/static/a.png' }
    wrapper = mountBar()
    expect(wrapper.find('img.topbar-avatar').attributes('src')).toBe('/static/a.png')
  })

  it('移动端汉堡发出 open-mobile（不做导航）', async () => {
    wrapper = mountBar()
    await wrapper.find('.topbar-burger').trigger('click')
    expect(wrapper.emitted('open-mobile')).toHaveLength(1)
    expect(h.push).not.toHaveBeenCalled()
  })
})

describe('顶栏工具位', () => {
  it('通知入口对学员与讲师出现（#2537：讲师也收章节审核结果）', () => {
    wrapper = mountBar()
    expect(wrapper.find('notification-panel-stub').exists()).toBe(true)

    wrapper.unmount()
    h.userInfo = { username: '导师甲', role: 'tutor' }
    wrapper = mountBar()
    expect(wrapper.find('notification-panel-stub').exists()).toBe(true)
  })

  it('通知入口不对管理员出现（admin 没有站内信箱，后端返回 403）', () => {
    h.userInfo = { username: '管理员', role: 'admin' }
    wrapper = mountBar()
    expect(wrapper.find('notification-panel-stub').exists()).toBe(false)
  })

  it('主题入口对所有角色出现（通知才分角色）', () => {
    h.userInfo = { username: '导师甲', role: 'tutor' }
    wrapper = mountBar()
    expect(wrapper.find('theme-toggle-stub').exists()).toBe(true)
    expect(wrapper.find('notification-panel-stub').exists()).toBe(true)
  })

  it('退出登录：确认后 revoke + 跳登录页', async () => {
    h.confirm.mockResolvedValue(undefined)
    h.signOut.mockResolvedValue({ revoked: true })
    wrapper = mountBar()
    await wrapper.findAllComponents(ElDropdown).at(-1)!.vm.$emit('command', 'logout')
    await flushPromises()
    expect(h.confirm).toHaveBeenCalled()
    expect(h.signOut).toHaveBeenCalledTimes(1)
    expect(h.push).toHaveBeenCalledWith({ name: 'Login' })
  })

  it('退出登录：用户取消则不动登录态', async () => {
    h.confirm.mockRejectedValue(new Error('cancel'))
    wrapper = mountBar()
    await wrapper.findAllComponents(ElDropdown).at(-1)!.vm.$emit('command', 'logout')
    await flushPromises()
    expect(h.signOut).not.toHaveBeenCalled()
    expect(h.push).not.toHaveBeenCalled()
  })
})
