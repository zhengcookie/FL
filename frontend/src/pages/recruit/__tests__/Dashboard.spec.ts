import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import { epLite } from '@/test/element-lite'

const listResumes = vi.fn()
const listMyRequests = vi.fn()
const listMyJobs = vi.fn()

vi.mock('@/api/recruit', () => ({
  recruitApi: {
    listResumes: (...args: unknown[]) => listResumes(...args),
    listMyRequests: (...args: unknown[]) => listMyRequests(...args)
  }
}))

vi.mock('@/api/job', () => ({
  jobApi: {
    listMyJobs: (...args: unknown[]) => listMyJobs(...args)
  }
}))

import Dashboard from '../Dashboard.vue'
import UiStatCard from '@/components/ui/UiStatCard.vue'

const routes = [
  ['Home', '/'],
  ['RecruitDashboard', '/recruit'],
  ['RecruitResumes', '/recruit/resumes'],
  ['RecruitResumeDetail', '/recruit/resumes/:id'],
  ['RecruitRequests', '/recruit/requests'],
  ['RecruitJobManage', '/recruit/jobs']
] as const

async function makeRouter() {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: routes.map(([name, path]) => ({ name, path, component: { template: '<div />' } }))
  })
  await router.push('/')
  await router.isReady()
  return router
}

function requestOf(over: Record<string, unknown> = {}) {
  return {
    id: 1,
    status: 'pending',
    company_name: '甲公司',
    contact_name: '王经理',
    created_at: '2026-09-01T10:00:00+08:00',
    message: '希望沟通',
    recruiter_id: 1,
    student_user_id: 7,
    updated_at: '2026-09-01T10:00:00+08:00',
    ...over
  }
}

function resumeOf(over: Record<string, unknown> = {}) {
  return {
    user_id: 1,
    real_name: '张三',
    real_name_masked: '张*',
    expected_position_extra: '叉车维修技师',
    expected_regions: ['广州', '佛山'],
    contact_state: 'pending',
    updated_at: '2026-09-01T10:00:00+08:00',
    ...over
  }
}

function defaultResponses() {
  listResumes.mockResolvedValue({
    items: [
      resumeOf(),
      resumeOf({ user_id: 2, real_name: '', real_name_masked: '李*', expected_position_extra: '', expected_regions: null, contact_state: 'approved' }),
      resumeOf({ user_id: 3, real_name: '王五', real_name_masked: '王*', expected_position_extra: '仓库管理', expected_regions: [], contact_state: '' })
    ],
    total: 12
  })
  listMyRequests.mockResolvedValue({
    items: [
      requestOf({ id: 1, student_user_id: 7, message: '希望沟通维修岗位', status: 'pending' }),
      requestOf({ id: 2, student_user_id: 8, message: '已同意交换联系方式', status: 'approved' }),
      requestOf({ id: 3, student_user_id: 9, message: '', status: 'pending' })
    ],
    total: 3,
    page: 1,
    page_size: 100
  })
  listMyJobs.mockResolvedValue({ items: [], total: 4, page: 1, pages: 1 })
}

async function mountPage() {
  setActivePinia(createPinia())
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
  defaultResponses()
})

describe('招聘工作台', () => {
  it('展示真实 KPI、最近联系申请与公开简历，行链接到真实落点', async () => {
    const w = await mountPage()
    expect(w.find('h1').text()).toBe('招聘工作台')
    expect(kpiOf(w)).toEqual([
      { label: '简历库', value: 12, unit: '份' },
      { label: '待同意申请', value: 2, unit: '条' },
      { label: '已同意申请', value: 1, unit: '条' },
      { label: '我的职位', value: 4, unit: '个' }
    ])

    const lists = w.findAll('.dashboard-list')
    expect(lists).toHaveLength(2)
    const [requestList, resumeList] = lists

    const requests = requestList.findAll('.dashboard-list-item')
    expect(requests).toHaveLength(3)
    expect(requests[0].text()).toContain('学员 #7')
    expect(requests[0].text()).toContain('希望沟通维修岗位')
    expect(requests[0].text()).toContain('待同意')
    expect(requests[1].text()).toContain('学员 #8')
    expect(requests[1].text()).toContain('已同意')
    expect(requests[2].text()).toContain('学员 #9')
    expect(requests[0].find('a').attributes('href')).toBe('/recruit/requests')

    const resumes = resumeList.findAll('.dashboard-list-item')
    expect(resumes).toHaveLength(3)
    expect(resumes[0].text()).toContain('张三')
    expect(resumes[0].text()).toContain('叉车维修技师')
    expect(resumes[0].text()).toContain('广州 / 佛山')
    expect(resumes[0].text()).toContain('待同意')
    expect(resumes[0].find('a').attributes('href')).toBe('/recruit/resumes/1')
    expect(resumes[1].text()).toContain('李*')
    expect(resumes[1].text()).toContain('期望职位未填写')
    expect(resumes[1].text()).toContain('已同意')
    expect(resumes[2].text()).toContain('王五')
    expect(resumes[2].find('a').attributes('href')).toBe('/recruit/resumes/3')

    expect(w.text()).not.toContain('状态统计基于已载入的')
    expect(listMyRequests).toHaveBeenCalledWith({ page: 1, page_size: 100 })
    expect(listMyJobs).toHaveBeenCalledWith({ page: 1, page_size: 1 })
  })

  it('申请聚合不完整时显示真实已载入数量说明', async () => {
    listMyRequests.mockResolvedValue({ items: [requestOf({ id: 9 })], total: 600, page: 1, page_size: 100 })
    const w = await mountPage()
    expect(w.text()).toContain('状态统计基于已载入的 1 条申请')
  })

  it('无数据时显示零值指标与两个空态', async () => {
    listResumes.mockResolvedValue({ items: [], total: 0 })
    listMyRequests.mockResolvedValue({ items: [], total: 0, page: 1, page_size: 100 })
    listMyJobs.mockResolvedValue({ items: [], total: 0, page: 1, pages: 0 })
    const w = await mountPage()
    expect(kpiOf(w).map((k) => k.value)).toEqual([0, 0, 0, 0])
    expect(w.text()).toContain('暂无联系申请')
    expect(w.text()).toContain('暂无公开简历')
  })

  it('任一接口失败显示错误态，重试重新装载并展示数据', async () => {
    listResumes.mockRejectedValueOnce(new Error('boom'))
    const w = await mountPage()
    expect(w.text()).toContain('工作台加载失败')

    listResumes.mockResolvedValue({ items: [resumeOf()], total: 1 })
    await (w.vm as unknown as Record<string, any>).retry()
    await flushPromises()
    expect(w.text()).toContain('张三')
    expect(kpiOf(w)[0].value).toBe(1)
  })
})
