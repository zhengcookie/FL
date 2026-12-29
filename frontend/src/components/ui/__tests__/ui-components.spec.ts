// UI 基础组件层冒烟测试。
// 目的不是覆盖样式，而是守住「能挂载、关键 props 生效、事件能发出」这条底线——
// 组件层一旦有人漏了 import 或改坏 props 默认值，这里会先炸。
import { describe, it, expect, afterEach, vi } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { nextTick } from 'vue'
import type { Component } from 'vue'
import { epLite } from '@/test/element-lite'

import UiBadge from '../UiBadge.vue'
import UiButton from '../UiButton.vue'
import UiCountTo from '../UiCountTo.vue'
import UiDialog from '../UiDialog.vue'
import UiEmptyState from '../UiEmptyState.vue'
import UiErrorState from '../UiErrorState.vue'
import UiInput from '../UiInput.vue'
import UiPageHeader from '../UiPageHeader.vue'
import UiProgress from '../UiProgress.vue'
import UiSelect from '../UiSelect.vue'
import UiStatCard from '../UiStatCard.vue'
import UiActionChip from '../UiActionChip.vue'
import UiSegmentTabs from '../UiSegmentTabs.vue'
import UiUnderlineTabs from '../UiUnderlineTabs.vue'
import UiPagination from '../UiPagination.vue'
import UiSwitch from '../UiSwitch.vue'
import UiCheckbox from '../UiCheckbox.vue'
import UiCheckboxGroup from '../UiCheckboxGroup.vue'
import UiRadioGroup from '../UiRadioGroup.vue'
import UiMoreMenu from '../UiMoreMenu.vue'
import UiSearchField from '../UiSearchField.vue'
import UiSearchTrigger from '../UiSearchTrigger.vue'
import UiFilterChips from '../UiFilterChips.vue'

const OPTIONS = [
  { label: '全部', value: 'all' },
  { label: '进行中', value: 'doing' }
]

function mountWith(comp: Component, props: Record<string, unknown> = {}) {
  return mount(comp, { props, global: { plugins: [epLite()] } })
}

describe('UiBadge', () => {
  it('角标数量超过 max 显示为 max+', () => {
    expect(mountWith(UiBadge, { count: 150, max: 99 }).text()).toBe('99+')
    expect(mountWith(UiBadge, { count: 5 }).text()).toBe('5')
  })

  it('dot 模式不渲染数字', () => {
    const w = mountWith(UiBadge, { count: 8, dot: true })
    expect(w.text()).toBe('')
  })

  it('数量为 0 时不渲染', () => {
    expect(mountWith(UiBadge, { count: 0 }).text()).toBe('')
  })
})

describe('UiStatCard', () => {
  it('渲染标签、数值与单位', () => {
    const w = mountWith(UiStatCard, { label: '学习时长', value: 128, unit: '分钟' })
    expect(w.text()).toContain('学习时长')
    expect(w.text()).toContain('128')
    expect(w.text()).toContain('分钟')
  })

  it('trend 为正显示上升箭头', () => {
    expect(mountWith(UiStatCard, { label: 'a', trend: 12 }).text()).toContain('↑')
    expect(mountWith(UiStatCard, { label: 'a', trend: -5 }).text()).toContain('↓')
  })

  it('loading 时不显示数值', () => {
    const w = mountWith(UiStatCard, { label: 'a', value: 42, loading: true })
    expect(w.text()).not.toContain('42')
  })
})

describe('UiEmptyState / UiErrorState', () => {
  it('空状态点击行动按钮抛出 action', async () => {
    const w = mountWith(UiEmptyState, { title: '暂无数据', actionText: '去选课' })
    expect(w.text()).toContain('暂无数据')
    await w.find('button').trigger('click')
    expect(w.emitted('action')).toHaveLength(1)
  })

  it('错误态点击重试抛出 retry', async () => {
    const w = mountWith(UiErrorState, { description: '网络异常' })
    expect(w.text()).toContain('网络异常')
    await w.find('button').trigger('click')
    expect(w.emitted('retry')).toHaveLength(1)
  })
})

describe('UiPageHeader', () => {
  it('page 头开启 back 后点击抛出 back', async () => {
    const w = mountWith(UiPageHeader, { title: '课程详情', back: true })
    const back = w.find('button')
    expect(back.attributes('aria-label')).toBe('返回')
    expect(back.attributes('title')).toBe('返回')
    await back.trigger('click')
    expect(w.emitted('back')).toHaveLength(1)
  })
})

describe('UiButton', () => {
  it('默认渲染真实 button', () => {
    const w = mountWith(UiButton)
    expect(w.element.tagName).toBe('BUTTON')
  })

  it('tag="a" 渲染真实链接并透传链接属性', async () => {
    const onClick = vi.fn()
    const w = mount(UiButton, {
      props: { tag: 'a' },
      attrs: { href: '/static/a.pdf', target: '_blank', onClick },
      global: { plugins: [epLite()] }
    })
    expect(w.element.tagName).toBe('A')
    expect(w.attributes('href')).toBe('/static/a.pdf')
    expect(w.attributes('target')).toBe('_blank')
    await w.trigger('click')
    expect(onClick).toHaveBeenCalled()
  })
})

describe('UiProgress / UiCountTo', () => {
  it('进度值超过 100 被夹到 100', () => {
    const w = mountWith(UiProgress, { value: 180 })
    expect(w.text()).not.toContain('180')
  })

  it('数字滚动首帧即显示终值，不依赖动画帧', () => {
    const w = mountWith(UiCountTo, { from: 0, to: 88 })
    expect(w.text()).toBe('88')
  })

  it('decimals 控制小数位', () => {
    expect(mountWith(UiCountTo, { to: 3.14159, decimals: 2 }).text()).toBe('3.14')
  })
})

describe('UiInput / UiSelect', () => {
  it('输入框输入后同步 modelValue', async () => {
    const w = mountWith(UiInput, { modelValue: '' })
    await w.find('input').setValue('叉车')
    expect(w.emitted('update:modelValue')?.[0]).toEqual(['叉车'])
  })

  it('下拉按 options 渲染选项', () => {
    const w = mountWith(UiSelect, { options: OPTIONS })
    expect(w.html()).toContain('el-select')
  })

  // #1981 批次 0：存量里 `#prefix` 命中 6 个文件（搜索框放大镜、密码框锁标），
  // 不补这层透传，管理端与认证页那两批就迁不动。断言落在 EP 自己的容器类上。
  it('UiInput 透传 #prefix / #suffix 到 el-input 的对应位置', () => {
    const w = mount(UiInput, {
      slots: { prefix: '<span class="probe-prefix">搜</span>', suffix: '<span class="probe-suffix">后</span>' },
      global: { plugins: [epLite()] }
    })
    expect(w.find('.el-input__prefix .probe-prefix').exists()).toBe(true)
    expect(w.find('.el-input__suffix .probe-suffix').exists()).toBe(true)
  })

  it('UiInput 透传 #prepend / #append（输入组）', () => {
    const w = mount(UiInput, {
      slots: { prepend: '<span class="probe-pre">https://</span>', append: '<span class="probe-app">.com</span>' },
      global: { plugins: [epLite()] }
    })
    expect(w.find('.el-input-group__prepend .probe-pre').exists()).toBe(true)
    expect(w.find('.el-input-group__append .probe-app').exists()).toBe(true)
  })

  // 分组是 UiSelect 原有契约表达不了的形态（存量 7 处，`options` 平铺放不下）。
  // 用 stub 替掉 el-select：真件把选项渲染进 teleport 出去的下拉，首帧 DOM 里看不到，
  // 断言会变成「测 EP 的懒渲染」而不是「测我们给了什么」。
  it('UiSelect 按 groups 渲染 el-option-group（与 options 互斥，groups 优先）', () => {
    const w = mount(UiSelect, {
      props: {
        options: [{ label: '不该出现', value: 'no' }],
        groups: [
          { label: '特种作业', options: [{ label: '叉车', value: 1 }] },
          { label: '技能等级', options: [{ label: '中级', value: 2 }] }
        ]
      },
      global: { stubs: { 'el-select': { template: '<div class="probe-select"><slot /></div>' } } }
    })
    const html = w.html()
    // 未注册的 el-option(-group) 在 stub 里按原生未知标签渲染，直接数开标签
    expect((html.match(/<el-option-group/g) ?? []).length).toBe(2)
    expect((html.match(/<el-option[ >]/g) ?? []).length).toBe(2)
    // 给了 groups 就抑制平铺 options（互斥，避免同屏两份）
    expect(html).not.toContain('不该出现')
  })

  it('UiSelect 的 multiple / filterable 落到 el-select', () => {
    const w = mountWith(UiSelect, { options: OPTIONS, multiple: true, filterable: true })
    const select = w.findComponent({ name: 'ElSelect' })
    expect(select.props('multiple')).toBe(true)
    expect(select.props('filterable')).toBe(true)
  })
})

describe('UiSearchField / UiSearchTrigger', () => {
  it('原生 input 有可访问名；Enter/提交触发 submit', async () => {
    const w = mount(UiSearchField, { props: { modelValue: '', ariaLabel: '全局搜索' } })
    const input = w.find('input[aria-label="全局搜索"]')
    expect(input.exists()).toBe(true)
    await w.find('form').trigger('submit')
    expect(w.emitted('submit')).toHaveLength(1)
  })

  it('输入同步 modelValue；清空按钮收回输入并聚焦', async () => {
    const w = mount(UiSearchField, {
      props: { modelValue: '液压' },
      attachTo: document.body,
      global: { plugins: [epLite()] }
    })
    const input = w.find('input')
    await input.setValue('叉车')
    expect(w.emitted('update:modelValue')?.[0]).toEqual(['叉车'])
    await w.find('button[aria-label="清空搜索"]').trigger('click')
    expect(w.emitted('clear')).toHaveLength(1)
    expect(w.emitted('update:modelValue')?.[1]).toEqual([''])
    expect((input.element as HTMLInputElement).value).toBe('')
    w.unmount()
  })

  it('loading 时提交按钮禁用并带 aria-busy', async () => {
    const w = mount(UiSearchField, { props: { modelValue: '', loading: true }, global: { plugins: [epLite()] } })
    expect(w.find('form').attributes('aria-busy')).toBeUndefined()
    expect(w.find('input').attributes('aria-busy')).toBe('true')
    expect(w.find('button[aria-label="搜索中"]').attributes('disabled')).toBeDefined()
    await w.find('form').trigger('submit')
    expect(w.emitted('submit')).toBeFalsy()
  })

  it('侧栏触发按钮折叠时只留图标与可访问名', async () => {
    const open = mount(UiSearchTrigger, { props: { shortcut: '⌘K' } })
    expect(open.attributes('aria-label')).toBe('全局搜索')
    expect(open.text()).toContain('搜索')
    expect(open.text()).toContain('⌘K')
    const collapsed = mount(UiSearchTrigger, { props: { collapsed: true } })
    expect(collapsed.attributes('aria-label')).toBe('全局搜索')
    expect(collapsed.text()).not.toContain('搜索')
    await collapsed.trigger('click')
    expect(collapsed.emitted('open')).toHaveLength(1)
  })
})

describe('UiFilterChips', () => {
  const options = [
    { label: '全部分类', value: 'all' },
    { label: '维修', value: 'repair', icon: 'wrench' as const }
  ]

  it('radiogroup/radio + aria-checked 与 roving tabindex', () => {
    const w = mount(UiFilterChips, { props: { modelValue: 'all', options, label: '搜索分类' } })
    expect(w.attributes('role')).toBe('radiogroup')
    expect(w.attributes('aria-label')).toBe('搜索分类')
    const btns = w.findAll('button')
    expect(btns[0].attributes('role')).toBe('radio')
    expect(btns[0].attributes('aria-checked')).toBe('true')
    expect(btns[0].attributes('tabindex')).toBe('0')
    expect(btns[1].attributes('tabindex')).toBe('-1')
  })

  it('点击与方向键都通过 update:modelValue/change 写回', async () => {
    const w = mount(UiFilterChips, { props: { modelValue: 'all', options, label: '搜索分类' } })
    await w.findAll('button')[1].trigger('click')
    expect(w.emitted('update:modelValue')?.[0]).toEqual(['repair'])
    expect(w.emitted('change')?.[0]).toEqual(['repair'])
    await w.setProps({ modelValue: 'repair' })
    await w.findAll('button')[1].trigger('keydown', { key: 'ArrowLeft' })
    expect(w.emitted('update:modelValue')?.[1]).toEqual(['all'])
  })
})

// el-dialog 把内容 teleport 到 body，有两个坑：
// 1. wrapper.html() 抓不到 teleport 内容，必须 attachTo: document.body 后直接查 document；
// 2. 首帧 DOM 未必就位（v-if + transition），mount 后要 flushPromises 才能断言；
//    且 unmount 后 transition 节点会残留，不清干净会让后续用例的 querySelectorAll 串到上一个弹窗。
describe('UiDialog', () => {
  afterEach(() => {
    document.body.innerHTML = ''
  })

  async function mountDialog(props: Record<string, unknown> = {}) {
    const w = mount(UiDialog, {
      props: { modelValue: true, ...props },
      attachTo: document.body,
      global: { plugins: [epLite()] }
    })
    await flushPromises()
    await nextTick()
    return w
  }

  function footerButtons() {
    return Array.from(document.querySelectorAll('.el-dialog__footer button'))
  }

  function findButton(text: string) {
    return footerButtons().find((b) => b.textContent?.includes(text))
  }

  it('hideFooter 时不渲染页脚', async () => {
    const w = await mountDialog({ title: '举报', hideFooter: true })
    expect(document.querySelector('.el-dialog__footer')).toBeNull()
    w.unmount()
  })

  it('点确定发 confirm，且不会顺带发 cancel', async () => {
    const w = await mountDialog({ title: '举报', confirmText: '提交' })
    findButton('提交')?.dispatchEvent(new MouseEvent('click', { bubbles: true }))
    await nextTick()
    expect(w.emitted('confirm')).toBeTruthy()
    expect(w.emitted('cancel')).toBeFalsy()
    w.unmount()
  })

  it('点取消发 cancel 并同步关闭 v-model', async () => {
    const w = await mountDialog({ title: '举报', cancelText: '取消' })
    findButton('取消')?.dispatchEvent(new MouseEvent('click', { bubbles: true }))
    await nextTick()
    expect(w.emitted('cancel')).toBeTruthy()
    expect(w.emitted('update:modelValue')?.[0]).toEqual([false])
    w.unmount()
  })

  it('destroy-on-close 与 append-to-body 透传到 el-dialog', async () => {
    const w = await mountDialog({ title: 'x', destroyOnClose: true, appendToBody: true })
    const dlg = w.findComponent({ name: 'ElDialog' })
    expect(dlg.props('destroyOnClose')).toBe(true)
    expect(dlg.props('appendToBody')).toBe(true)
    w.unmount()
  })

  it('默认不销毁、不挂 body（与裸 el-dialog 行为一致）', async () => {
    const w = await mountDialog({ title: 'x' })
    const dlg = w.findComponent({ name: 'ElDialog' })
    expect(dlg.props('destroyOnClose')).toBe(false)
    expect(dlg.props('appendToBody')).toBe(false)
    w.unmount()
  })

  it('showCancel=false 时页脚只剩确定按钮', async () => {
    const w = await mountDialog({ title: '提示', showCancel: false, confirmText: '知道了' })
    const labels = footerButtons().map((b) => b.textContent?.trim())
    expect(labels).toHaveLength(1)
    expect(labels[0]).toContain('知道了')
    w.unmount()
  })
})


describe('UiActionChip（操作药丸）', () => {
  it('渲染 label + count，点击发 click 事件', async () => {
    const w = mountWith(UiActionChip, { label: '点赞', count: 12, tone: 'like' })
    expect(w.text()).toContain('点赞')
    expect(w.text()).toContain('12')
    await w.trigger('click')
    expect(w.emitted('click')).toBeTruthy()
  })

  it('compact 不渲染可见 label，但保留 sr-only 可访问名', () => {
    const w = mountWith(UiActionChip, { label: '收藏', count: 3, compact: true })
    // 可见文本区：只有计数（label 进 sr-only，不参与可见层）
    expect(w.find('.sr-only').exists()).toBe(true)
    expect(w.find('.sr-only').text()).toContain('收藏')
    const visible = w.find('button').text().replace(w.find('.sr-only').text(), '')
    expect(visible).toContain('3')
  })

  it('disabled 不发 click', async () => {
    const w = mountWith(UiActionChip, { label: '点赞', disabled: true })
    await w.trigger('click')
    expect(w.emitted('click')).toBeFalsy()
  })
})

describe('UiSegmentTabs（分段选项卡）', () => {
  const opts = [
    { label: '近7天', value: '7d' },
    { label: '近30天', value: '30d' }
  ]

  it('单选组语义：容器 radiogroup、选项 radio + aria-checked（不再是选项卡，#2156）', () => {
    const w = mountWith(UiSegmentTabs, { modelValue: '7d', options: opts })
    const btns = w.findAll('button')
    expect(w.attributes('role')).toBe('radiogroup')
    expect(btns).toHaveLength(2)
    expect(btns[0].attributes('role')).toBe('radio')
    expect(btns[0].attributes('aria-checked')).toBe('true')
    expect(btns[1].attributes('aria-checked')).toBe('false')
    // 角色变了，旧属性不得回流
    expect(btns[0].attributes('aria-selected')).toBeUndefined()
  })

  it('roving tabindex：只有选中项能被 Tab 进入', () => {
    const w = mountWith(UiSegmentTabs, { modelValue: '30d', options: opts })
    const btns = w.findAll('button')
    expect(btns[0].attributes('tabindex')).toBe('-1')
    expect(btns[1].attributes('tabindex')).toBe('0')
  })

  it('方向键切换选中并发事件（右/左/Home/End）', async () => {
    const w = mountWith(UiSegmentTabs, { modelValue: '7d', options: [...opts, { label: '全部', value: 'all' }] })
    await w.findAll('button')[0].trigger('keydown', { key: 'ArrowRight' })
    expect(w.emitted('update:modelValue')?.[0]).toEqual(['30d'])
    expect(w.emitted('change')?.[0]).toEqual(['30d'])
    // 模拟 v-model 回写后再按 Home：从第 2 项跳到第 1 项
    await w.setProps({ modelValue: '30d' })
    await w.findAll('button')[1].trigger('keydown', { key: 'Home' })
    expect(w.emitted('update:modelValue')?.[1]).toEqual(['7d'])
    await w.setProps({ modelValue: '7d' })
    await w.findAll('button')[0].trigger('keydown', { key: 'ArrowLeft' })
    expect(w.emitted('update:modelValue')?.[2]).toEqual(['all'])
  })

  it('方向键后焦点落到新选中项', async () => {
    const w = mount(UiSegmentTabs, {
      props: { modelValue: '7d', options: opts },
      global: { plugins: [epLite()] },
      attachTo: document.body
    })
    const btns = w.findAll('button')
    ;(btns[0].element as HTMLElement).focus()
    await btns[0].trigger('keydown', { key: 'ArrowRight' })
    await nextTick()
    await nextTick()
    expect(document.activeElement).toBe(btns[1].element)
    w.unmount()
  })

  it('disabled 时方向键不改变选中', async () => {
    const w = mountWith(UiSegmentTabs, { modelValue: '7d', options: opts, disabled: true })
    await w.findAll('button')[0].trigger('keydown', { key: 'ArrowRight' })
    expect(w.emitted('update:modelValue')).toBeFalsy()
  })

  it('点击选项发 update:modelValue + change', async () => {
    const w = mountWith(UiSegmentTabs, { modelValue: '7d', options: opts })
    await w.findAll('button')[1].trigger('click')
    expect(w.emitted('update:modelValue')?.[0]).toEqual(['30d'])
    expect(w.emitted('change')?.[0]).toEqual(['30d'])
  })

  it('disabled 时点击不发事件', async () => {
    const w = mountWith(UiSegmentTabs, { modelValue: '7d', options: opts, disabled: true })
    await w.findAll('button')[1].trigger('click')
    expect(w.emitted('update:modelValue')).toBeFalsy()
  })

  it('options 变化后按 modelValue 重新标记选中项', async () => {
    const w = mountWith(UiSegmentTabs, { modelValue: '7d', options: opts })
    await w.setProps({ options: [...opts, { label: '全部', value: 'all' }] })
    const btns = w.findAll('button')
    expect(btns).toHaveLength(3)
    expect(btns[0].attributes('aria-checked')).toBe('true')
    expect(btns[2].attributes('aria-checked')).toBe('false')
  })
})

describe('UiUnderlineTabs（下划线选项卡）', () => {
  const opts = [
    { label: '编写', value: 'write' },
    { label: '预览', value: 'preview' }
  ]

  it('选项卡语义：tablist/tab + aria-selected，且只有激活项能被 Tab 进入', () => {
    const w = mountWith(UiUnderlineTabs, { modelValue: 'write', options: opts })
    const btns = w.findAll('button')
    expect(w.attributes('role')).toBe('tablist')
    expect(btns).toHaveLength(2)
    expect(btns[0].attributes('role')).toBe('tab')
    expect(btns[0].attributes('aria-selected')).toBe('true')
    expect(btns[1].attributes('aria-selected')).toBe('false')
    expect(btns[0].attributes('tabindex')).toBe('0')
    expect(btns[1].attributes('tabindex')).toBe('-1')
  })

  it('方向键移动并切换（左/右）', async () => {
    const w = mountWith(UiUnderlineTabs, { modelValue: 'write', options: opts })
    await w.findAll('button')[0].trigger('keydown', { key: 'ArrowRight' })
    expect(w.emitted('update:modelValue')?.[0]).toEqual(['preview'])
    expect(w.emitted('change')?.[0]).toEqual(['preview'])
    await w.setProps({ modelValue: 'preview' })
    await w.findAll('button')[1].trigger('keydown', { key: 'ArrowLeft' })
    expect(w.emitted('update:modelValue')?.[1]).toEqual(['write'])
  })

  it('给 panelId 时 tab 与面板建立 aria-controls / id 关联', () => {
    const w = mountWith(UiUnderlineTabs, { modelValue: 'write', options: opts, panelId: 'editor-panel' })
    const btns = w.findAll('button')
    expect(btns[0].attributes('aria-controls')).toBe('editor-panel')
    expect(btns[0].attributes('id')).toBe('editor-panel-tab-write')
    expect(btns[1].attributes('id')).toBe('editor-panel-tab-preview')
  })

  it('不给 panelId 时不渲染 aria-controls（面板尚未接线）', () => {
    const w = mountWith(UiUnderlineTabs, { modelValue: 'write', options: opts })
    expect(w.findAll('button')[0].attributes('aria-controls')).toBeUndefined()
  })

  it('点击选项发 update:modelValue + change', async () => {
    const w = mountWith(UiUnderlineTabs, { modelValue: 'write', options: opts })
    await w.findAll('button')[1].trigger('click')
    expect(w.emitted('update:modelValue')?.[0]).toEqual(['preview'])
    expect(w.emitted('change')?.[0]).toEqual(['preview'])
  })

  it('disabled 时按钮置灰且点击不发事件', async () => {
    const w = mountWith(UiUnderlineTabs, { modelValue: 'write', options: opts, disabled: true })
    const btn = w.findAll('button')[1]
    expect(btn.attributes('disabled')).toBeDefined()
    await btn.trigger('click')
    expect(w.emitted('update:modelValue')).toBeFalsy()
  })
})

describe('UiPagination', () => {
  it('默认渲染 total 与 pager，不出现每页条数选择器', () => {
    const w = mountWith(UiPagination, { total: 100 })
    expect(w.find('.el-pagination').exists()).toBe(true)
    expect(w.find('.el-pagination__total').exists()).toBe(true)
    expect(w.find('.el-pagination__sizes').exists()).toBe(false)
  })

  it('showSizes 开启后出现每页条数选择器', () => {
    const w = mountWith(UiPagination, { total: 100, showSizes: true, pageSize: 20 })
    expect(w.find('.el-pagination__sizes').exists()).toBe(true)
  })

  it('翻页发 update:currentPage 与 current-change', async () => {
    const w = mountWith(UiPagination, { total: 100, currentPage: 1 })
    await w.find('.btn-next').trigger('click')
    expect(w.emitted('update:currentPage')?.[0]).toEqual([2])
    expect(w.emitted('current-change')?.[0]).toEqual([2])
  })

  it('disabled 时不响应翻页', async () => {
    const w = mountWith(UiPagination, { total: 100, currentPage: 1, disabled: true })
    await w.find('.btn-next').trigger('click')
    expect(w.emitted('update:currentPage')).toBeFalsy()
  })
})

describe('UiSwitch', () => {
  it('v-model 经 defineModel 转发到 el-switch', async () => {
    const w = mountWith(UiSwitch, { modelValue: false })
    await w.setProps({ modelValue: true })
    expect(w.find('.el-switch').classes()).toContain('is-checked')
  })
})

describe('UiCheckbox / UiCheckboxGroup', () => {
  it('单体 v-model 转发 + label 走 attrs', async () => {
    const w = mountWith(UiCheckbox, { modelValue: true, label: '面议' })
    expect(w.find('.el-checkbox').classes()).toContain('is-checked')
    expect(w.text()).toContain('面议')
  })

  it('组内用法：value/label 走 attrs，选中状态由 group 管理', async () => {
    const w = mount(UiCheckboxGroup, {
      props: { modelValue: ['a'] },
      slots: { default: '<UiCheckbox value="a" label="A" /><UiCheckbox value="b" label="B" />' },
      global: { plugins: [epLite()], components: { UiCheckbox } }
    })
    await nextTick()
    const boxes = w.findAll('.el-checkbox')
    expect(boxes[0].classes()).toContain('is-checked')
    expect(boxes[1].classes()).not.toContain('is-checked')
  })

  it('group v-model 数组转发', async () => {
    const w = mountWith(UiCheckboxGroup, { modelValue: ['x'] })
    expect((w.find('.el-checkbox-group').element as HTMLInputElement)).toBeTruthy()
  })
})

describe('UiRadioGroup', () => {
  it('v-model 转发 + 组内选中态正确', async () => {
    const w = mount(UiRadioGroup, {
      props: { modelValue: 'b' },
      slots: { default: '<el-radio value="a">甲</el-radio><el-radio value="b">乙</el-radio>' },
      global: { plugins: [epLite()] }
    })
    await nextTick()
    const radios = w.findAll('.el-radio')
    expect(radios[1].classes()).toContain('is-checked')
  })
})

describe('UiMoreMenu（溢出菜单）', () => {
  afterEach(() => {
    document.body.innerHTML = ''
  })

  const ITEMS = [
    { key: 'report', label: '举报' },
    { key: 'delete', label: '删除', tone: 'danger' as const }
  ]

  async function mountMenu(items = ITEMS) {
    const w = mount(UiMoreMenu, {
      props: { items },
      attachTo: document.body,
      global: { plugins: [epLite()] }
    })
    await flushPromises()
    await nextTick()
    return w
  }

  it('items 为空时不渲染触发按钮（没有可治理的动作就不该有入口）', async () => {
    const w = await mountMenu([])
    expect(document.querySelector('.more-menu-trigger')).toBeNull()
    w.unmount()
  })

  it('渲染 ⋯ 触发按钮并带无障碍标签', async () => {
    const w = await mountMenu()
    const btn = document.querySelector('.more-menu-trigger')
    expect(btn).not.toBeNull()
    expect(btn?.getAttribute('aria-label')).toBe('更多操作')
    w.unmount()
  })

  it('展开后按 items 顺序渲染菜单项', async () => {
    const w = await mountMenu()
    document.querySelector('.more-menu-trigger')?.dispatchEvent(new MouseEvent('click', { bubbles: true }))
    await flushPromises()
    await nextTick()
    const rendered = Array.from(document.querySelectorAll('.el-dropdown-menu__item'))
    expect(rendered.map((i) => i.textContent?.trim())).toEqual(['举报', '删除'])
    w.unmount()
  })

  it('点菜单项发 select(key)', async () => {
    const w = await mountMenu()
    document.querySelector('.more-menu-trigger')?.dispatchEvent(new MouseEvent('click', { bubbles: true }))
    await flushPromises()
    await nextTick()
    const rendered = Array.from(document.querySelectorAll('.el-dropdown-menu__item'))
    rendered[1].dispatchEvent(new MouseEvent('click', { bubbles: true }))
    await flushPromises()
    expect(w.emitted('select')?.[0]).toEqual(['delete'])
    w.unmount()
  })
})
