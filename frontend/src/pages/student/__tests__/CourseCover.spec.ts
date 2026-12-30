import { mount } from '@vue/test-utils'
import { expect, it } from 'vitest'
import CourseCover from '../CourseCover.vue'
import hydraulic from '@/assets/workshop-0.webp'
import safety from '@/assets/lesson-2.webp'
import forklift from '@/assets/student-forklift.webp'

it('优先使用课程原图，加载失败后按课程名称配图，更换原图后重新加载', async () => {
  const cover = mount(CourseCover, { props: { title: '液压泵检修', src: '/original.webp' } })
  expect(cover.attributes('src')).toBe('/original.webp')
  await cover.trigger('error')
  expect(cover.attributes('src')).toBe(hydraulic)
  await cover.setProps({ src: '/updated.webp' })
  expect(cover.attributes('src')).toBe('/updated.webp')
  cover.unmount()
})

it('无法识别部件时使用通用叉车图', () => {
  const cover = mount(CourseCover, { props: { title: '入门导读' } })
  expect(cover.attributes('src')).toBe(forklift)
  cover.unmount()
})

it('安全培训使用防护用品封面', () => {
  const cover = mount(CourseCover, { props: { title: '叉车安全操作规范' } })
  expect(cover.attributes('src')).toBe(safety)
  cover.unmount()
})
