import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'
import { epLite } from '@/test/element-lite'

const getCourses = vi.fn()

vi.mock('@/api/tutor', () => ({
  tutorApi: {
    getCourses: (...args: unknown[]) => getCourses(...args)
  }
}))

import Dashboard from '../Dashboard.vue'
import UiStatCard from '@/components/ui/UiStatCard.vue'

async function makeRouter() {
  const routes = [
    ['Home', '/'],
    ['TutorDashboard', '/training/tutor'],
    ['TutorCourses', '/training/tutor/courses'],
    ['TutorChapterManage', '/training/tutor/course/:id/chapters']
  ].map(([name, path]) => ({ name, path, component: { template: '<div />' } }))
  const router = createRouter({ history: createMemoryHistory(), routes })
  await router.push('/')
  await router.isReady()
  return router
}

function courseOf(over: Record<string, unknown> = {}) {
  return {
    course_id: 1,
    name: '液压基础',
    chapter_count: 4,
    student_count: 12,
    claimed_by_me: true,
    ...over
  }
}

function pageOf(courses: unknown[], total = courses.length, pages = 1) {
  return { courses, page: 1, pages, total }
}

async function mountPage() {
  const router = await makeRouter()
  const w = mount(Dashboard, { global: { plugins: [epLite(), router] } })
  await flushPromises()
  return w
}

const kpiOf = (w: Awaited<ReturnType<typeof mountPage>>) =>
  w.findAllComponents(UiStatCard).map((card) => ({
    label: card.props('label'),
    value: card.props('value'),
    unit: card.props('unit')
  }))

beforeEach(() => {
  vi.clearAllMocks()
  getCourses.mockResolvedValue(pageOf([
    courseOf({ course_id: 1, name: '液压基础', chapter_count: 4, student_count: 12, claimed_by_me: true }),
    courseOf({ course_id: 2, name: '电气检修', chapter_count: 6, student_count: 20, claimed_by_me: false }),
    courseOf({ course_id: 3, name: '安全规范', chapter_count: 2, student_count: 0, claimed_by_me: true })
  ]))
})

describe('讲师工作台', () => {
  it('KPI 由真实课程聚合，课程列表与学员分布按数据渲染', async () => {
    const w = await mountPage()

    expect(w.find('h1').text()).toBe('讲师工作台')
    expect(kpiOf(w)).toEqual([
      { label: '课程总数', value: 3, unit: '门' },
      { label: '章节总数', value: 12, unit: '章' },
      { label: '学员总数', value: 32, unit: '人' },
      { label: '已认领课程', value: 2, unit: '门' }
    ])

    const rows = w.findAll('.dashboard-list-item')
    expect(rows).toHaveLength(3)
    expect(rows[0].text()).toContain('液压基础')
    expect(rows[0].text()).toContain('4 章 · 12 名学员')
    expect(rows[0].text()).toContain('已认领')
    expect(rows[1].text()).not.toContain('已认领')

    const bars = w.findAll('.dashboard-bar-item').map((row) => row.text())
    expect(bars[0]).toContain('电气检修')
    expect(bars[0]).toContain('20 名学员')
    expect(bars[1]).toContain('液压基础')
    expect(bars[2]).toContain('安全规范')
    expect(w.text()).not.toContain('统计基于已载入的')
  })

  it('分页读取课程直到达到 total，跨页 KPI 不丢', async () => {
    const first = Array.from({ length: 100 }, (_, i) => courseOf({ course_id: i + 1, name: `课程 ${i + 1}`, chapter_count: 1, student_count: 1, claimed_by_me: false }))
    const second = Array.from({ length: 20 }, (_, i) => courseOf({ course_id: 101 + i, name: `课程 ${101 + i}`, chapter_count: 1, student_count: 1, claimed_by_me: false }))
    getCourses.mockImplementation((params: { page?: number }) => Promise.resolve({
      courses: params.page === 1 ? first : second,
      page: params.page ?? 1,
      pages: 2,
      total: 120
    }))

    const w = await mountPage()
    expect(getCourses).toHaveBeenCalledTimes(2)
    expect(kpiOf(w).map((k) => k.value)).toEqual([120, 120, 120, 0])
    expect(w.text()).not.toContain('统计基于已载入的')
    expect(w.findAll('.dashboard-list-item')).toHaveLength(6)
  })

  it('超过 500 门时截断并显示已载入数量的真实说明', async () => {
    getCourses.mockImplementation((params: { page?: number }) => Promise.resolve({
      courses: Array.from({ length: 100 }, (_, i) => courseOf({ course_id: (params.page ?? 1) * 1000 + i, name: `课程 ${(params.page ?? 1)}-${i}`, chapter_count: 1, student_count: 0, claimed_by_me: false })),
      page: params.page ?? 1,
      pages: 6,
      total: 600
    }))

    const w = await mountPage()
    expect(getCourses).toHaveBeenCalledTimes(5)
    expect(kpiOf(w)[0].value).toBe(600)
    expect(w.text()).toContain('统计基于已载入的 500 门课程')
  })

  it('没有课程时显示空态与零值指标', async () => {
    getCourses.mockResolvedValue(pageOf([]))
    const w = await mountPage()
    expect(kpiOf(w).map((k) => k.value)).toEqual([0, 0, 0, 0])
    expect(w.text()).toContain('暂无课程')
    expect(w.text()).toContain('暂无学员数据')
  })

  it('接口失败显示错误态，重试走同一装载取得数据', async () => {
    getCourses.mockRejectedValueOnce(new Error('boom'))
    const w = await mountPage()
    expect(w.text()).toContain('页面加载失败')

    getCourses.mockResolvedValue(pageOf([courseOf()]))
    await (w.vm as unknown as Record<string, any>).handleRetry()
    await flushPromises()
    expect(w.text()).toContain('液压基础')
  })
})
