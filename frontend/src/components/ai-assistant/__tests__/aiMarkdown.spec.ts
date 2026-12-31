import { describe, it, expect, vi, beforeEach } from 'vitest'
import { nextTick } from 'vue'
import { mount } from '@vue/test-utils'
import AiMarkdown from '../AiMarkdown.vue'
import { MARKSTREAM_MERMAID_PROPS } from '@/utils/markstreamRuntime'

const theme = vi.hoisted(() => ({ store: undefined as any }))

vi.mock('@/stores/theme', async () => {
  const { reactive } = await import('vue')
  const store = reactive({
    mode: 'system',
    resolved: 'light' as 'light' | 'dark',
    setMode: vi.fn(),
    cycle: vi.fn()
  })
  theme.store = store
  return { useThemeStore: () => store }
})

vi.mock('markstream-vue', () => ({
  default: {
    name: 'MarkdownRender',
    props: ['mode', 'content', 'final', 'htmlPolicy', 'mermaidProps', 'fade', 'isDark'],
    template: '<div class="markdown-stub" :data-dark="String(isDark)">{{ content }}</div>'
  }
}))
vi.mock('markstream-vue/index.css', () => ({}))

beforeEach(() => {
  theme.store.resolved = 'light'
})

describe('AiMarkdown', () => {
  it('固定 chat + escape 安全渲染契约，并把主题 isDark 透传给 markstream', async () => {
    const w = mount(AiMarkdown, {
      props: { content: '**hi**' },
      attrs: { class: 'line-clamp-6' }
    })
    const stub = w.getComponent({ name: 'MarkdownRender' })
    expect(stub.props('mode')).toBe('chat')
    expect(stub.props('content')).toBe('**hi**')
    expect(stub.props('final')).toBe(true)
    expect(stub.props('htmlPolicy')).toBe('escape')
    expect(stub.props('fade')).toBe(false)
    expect(stub.props('mermaidProps')).toEqual(MARKSTREAM_MERMAID_PROPS)
    expect(stub.props('isDark')).toBe(false)
    expect(w.classes()).toContain('ai-markdown')
    expect(w.classes()).toContain('line-clamp-6')
    expect(w.classes()).not.toContain('ai-markdown-compact')

    theme.store.resolved = 'dark'
    await nextTick()
    expect(w.getComponent({ name: 'MarkdownRender' }).props('isDark')).toBe(true)
  })

  it('compact 加紧凑档并保留调用方 final 值', () => {
    const w = mount(AiMarkdown, {
      props: { content: '来源正文', final: false, compact: true }
    })
    const stub = w.getComponent({ name: 'MarkdownRender' })
    expect(stub.props('final')).toBe(false)
    expect(w.classes()).toContain('ai-markdown')
    expect(w.classes()).toContain('ai-markdown-compact')
  })
})

