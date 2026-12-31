// 助手消息动作行（ChatMessageActions）spec。
//
// 只有「复制」一个动作（答案要贴进工单、发到班组群）；剪贴板在内网 http（非安全上下文）
// 不可用，失败必须显式告知并让用户手抄，不能静默吞掉。
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { epLite } from '@/test/element-lite'

const elMessage = vi.hoisted(() => ({ warning: vi.fn(), error: vi.fn(), success: vi.fn() }))
vi.mock('element-plus', () => ({ ElMessage: elMessage }))

import ChatMessageActions from '../ChatMessageActions.vue'

function setClipboard(writeText: ReturnType<typeof vi.fn>) {
  Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true, writable: true })
}

function mountActions(content = '先查液压油位。') {
  return mount(ChatMessageActions, { props: { content }, global: { plugins: [epLite()] } })
}

beforeEach(() => {
  elMessage.success.mockClear()
  elMessage.warning.mockClear()
})

afterEach(() => {
  vi.useRealTimers()
})

describe('复制', () => {
  it('有正文时渲染复制按钮；正文为空整块不渲染', () => {
    const button = mountActions().find('button')
    expect(button.text()).toContain('复制')
    expect(button.classes()).toContain('copy-action')
    expect(button.classes()).toContain('bg-canvas')
    expect(button.attributes('aria-label')).toBe('复制回答内容')
    expect(mountActions('').find('button').exists()).toBe(false)
  })

  it('点击把正文原样写进剪贴板，按钮进入已复制反馈并提示成功', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined)
    setClipboard(writeText)
    const w = mountActions('先查液压油位。')
    await w.find('button').trigger('click')
    await flushPromises()
    expect(writeText).toHaveBeenCalledWith('先查液压油位。')
    expect(elMessage.success).toHaveBeenCalledWith('已复制')
    const button = w.find('button')
    expect(button.text()).toContain('已复制')
    expect(button.classes()).toContain('bg-ui-soft')
    expect(button.attributes('aria-label')).toBe('已复制回答内容')
    expect(w.find('[role="status"]').text()).toContain('回答内容已复制到剪贴板')
  })

  it('已复制状态在 1.6 秒后复位，再次点击会重置计时', async () => {
    vi.useFakeTimers()
    setClipboard(vi.fn().mockResolvedValue(undefined))
    const w = mountActions()
    await w.find('button').trigger('click')
    await flushPromises()
    expect(w.find('button').text()).toContain('已复制')

    await vi.advanceTimersByTimeAsync(1000)
    await w.find('button').trigger('click')
    await flushPromises()
    await vi.advanceTimersByTimeAsync(1000)
    expect(w.find('button').text()).toContain('已复制')

    await vi.advanceTimersByTimeAsync(600)
    expect(w.find('button').text()).toBe('复制')
    expect(w.find('button').classes()).toContain('bg-canvas')
    expect(w.find('[role="status"]').text()).toBe('')
  })

  it('剪贴板不可用时给出可行动的提示，不静默失败也不误报已复制', async () => {
    setClipboard(vi.fn().mockRejectedValue(new Error('NotAllowedError')))
    const w = mountActions()
    await w.find('button').trigger('click')
    await flushPromises()
    expect(elMessage.warning).toHaveBeenCalledWith('复制失败，请手动选择文字复制')
    expect(w.find('button').text()).toBe('复制')
    expect(w.find('button').classes()).toContain('bg-canvas')
  })
})
