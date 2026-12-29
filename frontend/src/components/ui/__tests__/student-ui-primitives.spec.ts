import { describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import { epLite } from '@/test/element-lite'
import UiIconButton from '../UiIconButton.vue'
import UiPageShell from '../UiPageShell.vue'
import UiList from '../UiList.vue'
import UiListRow from '../UiListRow.vue'
import UiStatStrip from '../UiStatStrip.vue'

describe('学员端共享件', () => {
  it('UiIconButton 是带可访问名、按压态的真实 button', () => {
    const w = mount(UiIconButton, { props: { icon: 'star', label: '收藏', pressed: true }, global: { plugins: [epLite()] } })
    expect(w.element.tagName).toBe('BUTTON')
    expect(w.attributes('aria-label')).toBe('收藏')
    expect(w.attributes('title')).toBe('收藏')
    expect(w.attributes('aria-pressed')).toBe('true')
    expect(w.find('svg').exists()).toBe(true)
  })

  it('UiPageShell 统一标题/操作/工具栏，back 发事件，hideTitle 仅保留读屏标题', async () => {
    const w = mount(UiPageShell, {
      props: { title: '我的笔记', back: true },
      slots: { actions: () => h('span', { class: 'action' }, '新建'), toolbar: () => h('span', { class: 'tool' }, '筛选'), default: () => h('p', { class: 'body' }, '内容') },
      global: { plugins: [epLite()] }
    })
    expect(w.find('h1').text()).toBe('我的笔记')
    expect(w.find('.action').text()).toBe('新建')
    expect(w.find('.tool').text()).toBe('筛选')
    expect(w.find('.body').text()).toBe('内容')
    expect(w.find('[data-slot="page-toolbar"]').exists()).toBe(true)
    await w.find('button').trigger('click')
    expect(w.emitted('back')).toHaveLength(1)

    const hidden = mount(UiPageShell, { props: { title: '全局搜索', hideTitle: true }, global: { plugins: [epLite()] } })
    expect(hidden.find('h1').classes()).toContain('sr-only')
  })

  it('UiList/UiListRow 只读、可点按钮行与空态；不产生 div 冒充按钮', async () => {
    const ListFixture = defineComponent({
      components: { UiList, UiListRow },
      setup() {
        const clicked = vi.fn()
        return { clicked }
      },
      render() {
        return h(UiList, null, {
          default: () => [
            h(UiListRow, { title: '课程 A', description: '第一章', onClick: this.clicked }),
            h(UiListRow, { title: '只读行' }),
            h(UiListRow, { title: '可点行', clickable: true, onClick: this.clicked })
          ]
        })
      }
    })
    const w = mount(ListFixture, { global: { plugins: [epLite()] } })
    expect(w.findAll('li')).toHaveLength(3)
    expect(w.findAll('button')).toHaveLength(1)
    expect(w.findAll('a')).toHaveLength(0)
    await w.find('button').trigger('click')
    expect((w.vm as unknown as { clicked: ReturnType<typeof vi.fn> }).clicked).toHaveBeenCalledTimes(1)
    const empty = mount(UiList, { props: { empty: true, emptyText: '暂无记录' } })
    expect(empty.text()).toContain('暂无记录')
  })

  it('UiStatStrip 使用 dl/dt/dd 并呈现数值、单位与语气', () => {
    const w = mount(UiStatStrip, { props: { columns: 3, items: [{ label: '连续打卡', value: 3, suffix: '天', tone: 'primary' }, { label: '累计', value: 9 }] } })
    expect(w.find('dl').exists()).toBe(true)
    expect(w.findAll('dt').map(d => d.text())).toEqual(['连续打卡', '累计'])
    expect(w.text()).toContain('3')
    expect(w.text()).toContain('天')
    expect(w.findAll('dd')[0].find('span').classes()).toContain('text-ui-soft-ink')
  })
})
