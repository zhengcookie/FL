import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import { epLite } from '@/test/element-lite'
import { formatDurationCompact } from '@/utils/format'

const getStatistics = vi.fn()
const authState = vi.hoisted(() => ({
  userInfo: { role: 'admin' },
  capabilities: [] as string[]
}))

vi.mock('@/api/admin', () => ({
  adminApi: {
    getStatistics: (...args: unknown[]) => getStatistics(...args)
  }
}))

vi.mock('@/stores/auth', () => ({
  useAuthStore: () => authState
}))

import Dashboard from '../Dashboard.vue'
import UiStatCard from '@/components/ui/UiStatCard.vue'

const ALL_CAPABILITIES = [
  'statistics.read',
  'profile.review',
  'contribution.review',
  'question.review',
  'chapter.review',
  'hrwai_user.manage',
  'course.manage',
  'forum.moderate',
  'feedback.manage'
]

const statsData = {
  overview: { total_students: 120, active_today: 30, total_courses: 8, total_study_duration: 90 },
  course_stats: [
    { course_id: 1, name: '课程 A', study_count: 5, avg_progress: 30, total_duration: 10 },
    { course_id: 2, name: '课程 B', study_count: 12, avg_progress: 60, total_duration: 20 },
    { course_id: 3, name: '课程 C', study_count: 8, avg_progress: 40, total_duration: 15 }
  ]
}

async function makeRouter() {
  const paths: Record<string, string> = {
    Home: '/',
    Statistics: '/admin/statistics',
    ProfileReview: '/admin/profile-review',
    ContributionManage: '/admin/contribution-manage',
    QuestionReview: '/admin/question-review',
    ChapterReview: '/admin/chapter-review',
    HrwaiUserManage: '/admin/hrwai-users',
    CourseCatalog: '/admin/course-catalog',
    ForumManage: '/admin/forum-manage',
    AdminFeedbackManage: '/admin/feedback'
  }
  const router = createRouter({
    history: createMemoryHistory(),
    routes: Object.entries(paths).map(([name, path]) => ({ name, path, component: { template: '<div />' } }))
  })
  await router.push('/')
  await router.isReady()
  return router
}

async function mountPage() {
  setActivePinia(createPinia())
  const router = await makeRouter()
  const w = mount(Dashboard, { global: { plugins: [epLite(), router] } })
  await flushPromises()
  return w
}

beforeEach(() => {
  vi.clearAllMocks()
  authState.userInfo = { role: 'admin' }
  authState.capabilities = [...ALL_CAPABILITIES]
  getStatistics.mockResolvedValue(statsData)
})

describe('管理员工作台', () => {
  it('有统计权限时展示真实 KPI 与按学习人数排序的热度列表，快捷入口按能力提供', async () => {
    const w = await mountPage()
    expect(getStatistics).toHaveBeenCalledTimes(1)
    expect(w.find('h1').text()).toBe('工作台')

    const cards = w.findAllComponents(UiStatCard).map((card) => ({
      label: card.props('label'),
      value: card.props('value')
    }))
    expect(cards).toEqual([
      { label: '学员总数', value: 120 },
      { label: '今日活跃学员', value: 30 },
      { label: '课程总数', value: 8 },
      { label: '总学习时长', value: formatDurationCompact(90) }
    ])

    const bars = w.findAll('.dashboard-bar-item').map((row) => row.text())
    expect(bars[0]).toContain('课程 B')
    expect(bars[0]).toContain('12 人学习')
    expect(bars[1]).toContain('课程 C')
    expect(bars[2]).toContain('课程 A')

    expect(w.findAll('[data-dashboard-panel]')).toHaveLength(3)
    expect(w.text()).toContain('课程学习热度')
    expect(w.text()).toContain('审核处理')
    expect(w.text()).toContain('常用管理')
    expect(w.text()).toContain('资料审核')
    expect(w.text()).toContain('用户管理')
    expect(w.findAll('a').map((a) => a.attributes('href'))).toEqual(expect.arrayContaining([
      '/admin/statistics',
      '/admin/profile-review',
      '/admin/hrwai-users'
    ]))
  })

  it('没有统计权限时不请求 statistics，只显示仍有权限的快捷入口', async () => {
    authState.capabilities = ['profile.review']
    const w = await mountPage()
    expect(getStatistics).not.toHaveBeenCalled()
    expect(w.text()).not.toContain('查看统计分析')
    expect(w.findAllComponents(UiStatCard)).toHaveLength(0)
    expect(w.text()).toContain('审核处理')
    expect(w.text()).toContain('资料审核')
    expect(w.text()).not.toContain('常用管理')
    expect(w.text()).not.toContain('课程学习热度')
  })

  it('没有任何能力时不请求 statistics 并保留兜底提示', async () => {
    authState.capabilities = []
    const w = await mountPage()
    expect(getStatistics).not.toHaveBeenCalled()
    expect(w.text()).toContain('请从侧栏进入你有权限使用的页面。')
  })

  it('统计请求失败时显示错误态与重试，快捷入口仍可用', async () => {
    getStatistics.mockRejectedValueOnce(new Error('boom'))
    const w = await mountPage()
    expect(w.text()).toContain('统计摘要加载失败')
    expect(w.text()).toContain('资料审核')
    expect(w.text()).toContain('用户管理')

    getStatistics.mockResolvedValue(statsData)
    await (w.vm as unknown as Record<string, any>).retry()
    await flushPromises()
    expect(w.findAllComponents(UiStatCard)[0].props('value')).toBe(120)
  })

  it('课程学习热度无数据时显示空态，不伪造排名', async () => {
    getStatistics.mockResolvedValue({ overview: statsData.overview, course_stats: [] })
    const w = await mountPage()
    expect(w.text()).toContain('暂无课程学习数据')
    expect(w.findAll('.dashboard-bar-item')).toHaveLength(0)
  })
})
