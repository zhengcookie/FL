import { mount } from '@vue/test-utils'
import { expect, it } from 'vitest'
import AnswerResultCard from '@/components/practice/AnswerResultCard.vue'
import LearningRing from '@/components/student/LearningRing.vue'
import LearningSkeleton from '../LearningSkeleton.vue'

it('未判分不暴露参考答案，判分后对照展示，保留真实零值', async () => {
  const result = mount(AnswerResultCard, { props: {
    isCorrect: null, userAnswer: ['B', 'C'], correctAnswer: 'A、B', accuracyRate: 0
  } })
  expect(result.get('[role="status"]').text()).toContain('等待批改')
  expect(result.text()).not.toContain('A、B')
  expect(result.text()).not.toContain('回答错误')
  await result.setProps({ isCorrect: false })
  expect(result.text()).toContain('回答错误')
  expect(result.text()).toContain('B、C')
  expect(result.text()).toContain('A、B')
  expect(result.text()).toContain('0%')
  expect(result.text()).not.toContain('用时')
  await result.setProps({ isCorrect: true, userAnswer: 'A、B' })
  expect(result.text()).toContain('回答正确')
  expect(result.text().match(/A、B/g)).toHaveLength(1)
  result.unmount()
})

it('进度环仅在达到 100% 时显示完成', async () => {
  const ring = mount(LearningRing, { props: { label: '本章阅读进度', value: 99.8 } })
  expect(ring.attributes('aria-valuenow')).toBe('99')
  expect(ring.classes()).not.toContain('done')
  await ring.setProps({ value: 100 })
  expect(ring.classes()).toContain('done')
  await ring.setProps({ value: -1 })
  expect(ring.attributes('aria-valuenow')).toBe('0')
  ring.unmount()
})

it('题目加载时提供状态名称', () => {
  const view = mount(LearningSkeleton, { props: { variant: 'question', label: '正在加载题目' } })
  expect(view.get('[role="status"]').text()).toBe('正在加载题目')
  view.unmount()
})
