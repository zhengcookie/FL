import { describe, it, expect } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { epLite } from '@/test/element-lite'

import PublishPreviewDialog from '../PublishPreviewDialog.vue'
import PublishMarkdown from '../PublishMarkdown.vue'

function mountDialog(props: Record<string, unknown>) {
  return mount(PublishPreviewDialog, {
    props: { modelValue: true, ...props },
    global: { plugins: [epLite()] },
    attachTo: document.body
  })
}

describe('PublishPreviewDialog 的正文形态', () => {
  it('预览章节 Markdown', async () => {
    const wrapper = mountDialog({ content: '# 标题' })
    // el-dialog 走 teleport/transition，内容要等一帧才进 DOM
    await flushPromises()
    await new Promise((r) => setTimeout(r, 0))

    expect(wrapper.findComponent(PublishMarkdown).exists()).toBe(true)
    expect(wrapper.getComponent(PublishMarkdown).props('content')).toBe('# 标题')
    wrapper.unmount()
  })
})
