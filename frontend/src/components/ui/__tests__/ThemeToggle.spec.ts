import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount } from '@vue/test-utils'
import { ElDropdown } from 'element-plus/es/components/dropdown/index.mjs'

const h = vi.hoisted(() => ({
  setMode: vi.fn(),
  mode: 'system' as 'system' | 'light' | 'dark',
  resolved: 'light' as 'light' | 'dark'
}))

vi.mock('@/stores/theme', () => ({
  useThemeStore: () => ({
    get mode() {
      return h.mode
    },
    get resolved() {
      return h.resolved
    },
    setMode: h.setMode
  })
}))

import { epLite } from '@/test/element-lite'
import UiIcon from '@/components/ui/UiIcon.vue'
import ThemeToggle from '../ThemeToggle.vue'

function mountToggle(variant?: 'card' | 'ghost' | 'topbar') {
  return mount(ThemeToggle, {
    props: variant ? { variant } : {},
    global: { plugins: [epLite()] }
  })
}

beforeEach(() => {
  vi.clearAllMocks()
  h.mode = 'system'
  h.resolved = 'light'
})

describe('主题切换按钮', () => {
  it('触发器图标 = 当前三态之一，「跟随系统」优先于 resolved', () => {
    // 每个模式各挂一次：store 是 mock 出来的普通对象，改字段不会触发 computed 重算
    // （真 store 是响应式的，这里测的是「取哪张图」的判据，不是响应性）
    const iconOf = (mode: string, resolved: string) => {
      h.mode = mode as typeof h.mode
      h.resolved = resolved as typeof h.resolved
      const w = mountToggle('topbar')
      const name = w.findComponent(UiIcon).props('name')
      w.unmount()
      return name
    }
    expect(iconOf('system', 'dark'), '跟随系统优先于 resolved，不被伪装成「深色」').toBe('theme-system')
    expect(iconOf('system', 'light')).toBe('theme-system')
    expect(iconOf('dark', 'dark')).toBe('moon')
    expect(iconOf('light', 'light')).toBe('sun')
  })

  it('菜单命令驱动 setMode（三态都能直达，不再循环）', async () => {
    const w = mountToggle('topbar')
    for (const mode of ['light', 'dark', 'system'] as const) {
      await w.findComponent(ElDropdown).vm.$emit('command', mode)
      expect(h.setMode).toHaveBeenLastCalledWith(mode)
    }
    expect(h.setMode).toHaveBeenCalledTimes(3)
  })
})
