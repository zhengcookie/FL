import { mount } from '@vue/test-utils'
import { expect, it } from 'vitest'
import StudyChoices from '../StudyChoices.vue'

const items = [
  { id: 0, name: '全部分类' },
  { id: 2, name: '焊工证' },
  { id: 4, name: '工程机械维修工（叉车维修方向）五级' },
  { id: 5, name: '工程机械维修工（叉车维修方向）四级' }
]

it('展开职业不改变筛选，选等级才提交对应 ID，收起保留等级', async () => {
  const view = mount(StudyChoices, { props: { label: '课程分类', items, modelValue: 0 } })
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

it('单个等级保留全名，历史未分类的字符串值不变', async () => {
  const view = mount(StudyChoices, { props: { label: '记录分类', modelValue: null,
    items: [...items.slice(0, 3), { id: 'unclassified', name: '历史未分类' }] } })
  expect(view.get('button[value="4"]').text()).toBe(items[2].name)
  await view.get('button[value="unclassified"]').trigger('click')
  expect(view.emitted('update:modelValue')).toEqual([['unclassified']])
  view.unmount()
})

it('长列表折叠后仍显示从链接预选的分类', async () => {
  const view = mount(StudyChoices, { props: { label: '分类', modelValue: 8,
    items: Array.from({ length: 9 }, (_, id) => ({ id, name: '分类' + id })) } })
  expect(view.get('button[value="8"]').attributes('aria-pressed')).toBe('true')
  expect(view.find('button[value="7"]').exists()).toBe(false)
  await view.get('button[aria-expanded]').trigger('click')
  expect(view.find('button[value="7"]').exists()).toBe(true)
  view.unmount()
})
