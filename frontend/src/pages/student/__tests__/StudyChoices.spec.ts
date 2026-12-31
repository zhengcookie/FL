import { mount, DOMWrapper } from '@vue/test-utils'
import { nextTick } from 'vue'
import { afterEach, expect, it } from 'vitest'
import StudyChoices from '../StudyChoices.vue'

const items = [
  { id: 0, name: '全部分类' },
  { id: 2, name: '焊工证' },
  { id: 4, name: '工程机械维修工（叉车维修方向）五级' },
  { id: 5, name: '工程机械维修工（叉车维修方向）四级' }
]

afterEach(() => {
  document.body.innerHTML = ''
})

function panel() {
  const el = document.querySelector('[data-study-choices-panel]')
  expect(el).toBeTruthy()
  return new DOMWrapper(el as HTMLElement)
}

async function openPanel(view: ReturnType<typeof mount>) {
  await view.get('button[aria-haspopup="dialog"]').trigger('click')
  await nextTick()
  return panel()
}

it('inline：展开职业不改变筛选，选等级才提交对应 ID，收起保留等级', async () => {
  const view = mount(StudyChoices, { props: { label: '课程分类', items, modelValue: 0, variant: 'inline' } })
  const family = view.get('button[aria-expanded]')
  expect(family.text()).toBe('工程机械维修工（叉车维修方向）')
  await family.trigger('click')
  expect(view.emitted('update:modelValue')).toBeUndefined()
  await view.get('button[value="5"]').trigger('click')
  expect(view.emitted('update:modelValue')).toEqual([[5]])
  await view.setProps({ modelValue: 5 })
  expect(view.get('button[value="5"]').attributes('aria-pressed')).toBe('true')
  await family.trigger('click')
  expect(family.text()).toContain('四级')
  await view.get('button[value="0"]').trigger('click')
  expect(view.emitted('change')).toEqual([[5], [0]])
  view.unmount()
})

it('inline：单个等级保留全名，历史未分类的字符串值不变', async () => {
  const view = mount(StudyChoices, { props: { label: '记录分类', modelValue: null, variant: 'inline',
    items: [...items.slice(0, 3), { id: 'unclassified', name: '历史未分类' }] } })
  expect(view.get('button[value="4"]').text()).toBe(items[2].name)
  await view.get('button[value="unclassified"]').trigger('click')
  expect(view.emitted('update:modelValue')).toEqual([['unclassified']])
  view.unmount()
})

it('inline：长列表折叠后仍显示从链接预选的分类', async () => {
  const view = mount(StudyChoices, { props: { label: '分类', modelValue: 8, variant: 'inline',
    items: Array.from({ length: 9 }, (_, id) => ({ id, name: '分类' + id })) } })
  expect(view.get('button[value="8"]').attributes('aria-pressed')).toBe('true')
  expect(view.find('button[value="7"]').exists()).toBe(false)
  await view.get('button[aria-expanded]').trigger('click')
  expect(view.find('button[value="7"]').exists()).toBe(true)
  view.unmount()
})

it('popover：触发器显示当前分类，展开后左分类右等级，展开与切换家族都不发事件', async () => {
  const view = mount(StudyChoices, { props: { label: '本次练习分类', items, modelValue: 0, variant: 'popover' }, attachTo: document.body })
  const trigger = view.get('button[aria-haspopup="dialog"]')
  expect(trigger.attributes('aria-expanded')).toBe('false')
  expect(trigger.attributes('aria-label')).toContain('全部分类')
  expect(trigger.attributes('aria-controls')).toBeUndefined()
  expect(document.querySelector('[data-study-choices-panel]')).toBeNull()
  await trigger.trigger('click')
  await nextTick()
  expect(trigger.attributes('aria-expanded')).toBe('true')
  expect(trigger.attributes('aria-controls')).toBe(panel().attributes('id'))
  expect(panel().attributes('role')).toBe('dialog')
  expect(panel().attributes('aria-label')).toBe('本次练习分类')
  const family = panel().findAll('button').find(b => b.text().includes('工程机械维修工（叉车维修方向）'))!
  expect(family.attributes('aria-current')).toBe('true')
  expect(panel().find('button[value="5"]').text()).toBe('四级')
  await family.trigger('click')
  expect(view.emitted('update:modelValue')).toBeUndefined()
  expect(view.emitted('change')).toBeUndefined()
  expect(panel().find('button[value="5"]').attributes('aria-pressed')).toBe('false')
  view.unmount()
})

it('popover：选等级才提交，选中后自动关闭并回焦触发器，重复点击不再 emit', async () => {
  const view = mount(StudyChoices, { props: { label: '课程分类', items, modelValue: 0, variant: 'popover' }, attachTo: document.body })
  const trigger = view.get('button[aria-haspopup="dialog"]')
  await openPanel(view)
  const family = panel().findAll('button').find(b => b.text().includes('工程机械维修工（叉车维修方向）'))!
  await family.trigger('click')
  await panel().get('button[value="5"]').trigger('click')
  await nextTick()
  expect(view.emitted('update:modelValue')).toEqual([[5]])
  expect(view.emitted('change')).toEqual([[5]])
  expect(document.querySelector('[data-study-choices-panel]')).toBeNull()
  expect(trigger.attributes('aria-expanded')).toBe('false')
  expect(document.activeElement).toBe(trigger.element)
  await view.setProps({ modelValue: 5 })
  expect(trigger.text()).toContain('四级')
  const reopened = await openPanel(view)
  expect(reopened.find('button[value="5"]').attributes('aria-pressed')).toBe('true')
  await reopened.get('button[value="5"]').trigger('click')
  await nextTick()
  expect(view.emitted('update:modelValue')).toEqual([[5]])
  expect(document.querySelector('[data-study-choices-panel]')).toBeNull()
  view.unmount()
})

it('popover：单等级项与字符串 id 直接提交，没有多等级家族时不渲染右栏', async () => {
  const flatItems = [
    { id: 'all' as const, name: '全部分类' },
    { id: 'unclassified' as const, name: '历史未分类' }
  ]
  const view = mount(StudyChoices, { props: { label: '记录分类', items: flatItems, modelValue: null, variant: 'popover' }, attachTo: document.body })
  expect(view.get('button[aria-haspopup="dialog"]').text()).toContain('未选择')
  const p = await openPanel(view)
  expect(p.find('[role="group"][aria-label="记录分类分类"]').exists()).toBe(true)
  expect(p.findAll('button').map(b => b.text())).toEqual(['全部分类', '历史未分类'])
  expect(p.text()).not.toContain('选择等级')
  await p.get('button[value="unclassified"]').trigger('click')
  await nextTick()
  expect(view.emitted('update:modelValue')).toEqual([['unclassified']])
  expect(view.emitted('change')).toEqual([['unclassified']])
  view.unmount()
})

it('popover：超过 5 组仍全部渲染（无更多分类），空列表不渲染', async () => {
  const many = Array.from({ length: 7 }, (_, i) => ({ id: i, name: '分类' + i }))
  const view = mount(StudyChoices, { props: { label: '分类', items: many, modelValue: null, variant: 'popover' }, attachTo: document.body })
  const p = await openPanel(view)
  expect(p.findAll('button')).toHaveLength(7)
  expect(p.text()).not.toContain('更多分类')
  view.unmount()
  const empty = mount(StudyChoices, { props: { label: '分类', items: [], modelValue: null } })
  expect(empty.find('button').exists()).toBe(false)
  empty.unmount()
})

it('popover：disabled 不打开；id 透传触发器；Escape 与外点关闭并正确回焦', async () => {
  const disabled = mount(StudyChoices, { props: { label: '分类', items, modelValue: 0, disabled: true }, attachTo: document.body })
  expect(disabled.get('button[aria-haspopup="dialog"]').attributes('disabled')).toBeDefined()
  await disabled.get('button[aria-haspopup="dialog"]').trigger('click')
  await nextTick()
  expect(document.querySelector('[data-study-choices-panel]')).toBeNull()
  disabled.unmount()
  const view = mount(StudyChoices, { props: { label: '课程分类', items, modelValue: 0, id: 'upload-category' }, attachTo: document.body })
  const trigger = view.get('button[aria-haspopup="dialog"]')
  expect(trigger.attributes('id')).toBe('upload-category')
  const p = await openPanel(view)
  await p.trigger('keydown', { key: 'Escape' })
  await nextTick()
  expect(document.querySelector('[data-study-choices-panel]')).toBeNull()
  expect(document.activeElement).toBe(trigger.element)
  await openPanel(view)
  document.body.dispatchEvent(new Event('pointerdown', { bubbles: true }))
  await nextTick()
  expect(document.querySelector('[data-study-choices-panel]')).toBeNull()
  view.unmount()
})

it('popover：打开时聚焦选中项（无选中则聚焦第一项）', async () => {
  const view = mount(StudyChoices, { props: { label: '课程分类', items, modelValue: 5, variant: 'popover' }, attachTo: document.body })
  await openPanel(view)
  await nextTick()
  const selected = panel().find('button[value="5"]')
  expect(document.activeElement).toBe(selected.element)
  view.unmount()
})
