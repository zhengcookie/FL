import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'
import { epLite } from '@/test/element-lite'
import DashboardPanel from '../DashboardPanel.vue'
import DashboardList from '../DashboardList.vue'
import DashboardBarList from '../DashboardBarList.vue'

async function makeRouter() {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/', name: 'Home', component: { template: '<div />' } },
      { path: '/courses/:id', name: 'Course', component: { template: '<div />' } }
    ]
  })
  await router.push('/')
  await router.isReady()
  return router
}

describe('DashboardPanel', () => {
  it('渲染标题、说明、操作与页脚插槽，沿用扁平卡片', () => {
    const w = mount(DashboardPanel, {
      props: { title: '课程学习热度', description: '真实学习数据' },
      slots: {
        actions: '<button type="button">操作</button>',
        default: '<p class="panel-body">面板内容</p>',
        footer: '<p class="panel-footer">页脚</p>'
      }
    })
    expect(w.attributes('data-dashboard-panel')).toBeDefined()
    expect(w.classes()).toContain('rounded-card')
    expect(w.find('h2').text()).toBe('课程学习热度')
    expect(w.text()).toContain('真实学习数据')
    expect(w.find('button').text()).toBe('操作')
    expect(w.find('.panel-body').text()).toBe('面板内容')
    expect(w.find('.panel-footer').text()).toBe('页脚')
  })
})

describe('DashboardList', () => {
  it('有落点的行是真实链接，徽章/数值可见，只读行不生成链接', async () => {
    const router = await makeRouter()
    const w = mount(DashboardList, {
      props: {
        items: [
          {
            key: 'course-7',
            title: '液压系统检修',
            subtitle: '第 3 章',
            icon: 'notebook',
            badge: '已认领',
            badgeTone: 'brand',
            to: { name: 'Course', params: { id: 7 } }
          },
          { key: 'plain', title: '只读行', value: '12', valueTone: 'ok' }
        ]
      },
      global: { plugins: [epLite(), router] }
    })
    const rows = w.findAll('.dashboard-list-item')
    expect(rows).toHaveLength(2)
    const link = rows[0].find('a')
    expect(link.exists()).toBe(true)
    expect(link.attributes('href')).toBe('/courses/7')
    expect(link.text()).toContain('液压系统检修')
    expect(link.text()).toContain('已认领')
    expect(rows[0].find('svg').exists()).toBe(true)
    expect(rows[1].find('a').exists()).toBe(false)
    expect(rows[1].text()).toContain('只读行')
    expect(rows[1].text()).toContain('12')
  })

  it('没有条目时显示空态文案', () => {
    const w = mount(DashboardList, {
      props: { items: [], emptyText: '暂无进行中的课程' }
    })
    expect(w.text()).toContain('暂无进行中的课程')
    expect(w.findAll('.dashboard-list-item')).toHaveLength(0)
  })
})

describe('DashboardBarList', () => {
  it('按最大值归一化条宽，保留真实数值与后缀，零值显示为 0%', () => {
    const w = mount(DashboardBarList, {
      props: {
        items: [
          { key: 'a', label: '课程 A', value: 10, suffix: '人学习' },
          { key: 'b', label: '课程 B', value: 5, suffix: '人学习' },
          { key: 'c', label: '课程 C', value: 0, suffix: '人学习' }
        ]
      }
    })
    const rows = w.findAll('.dashboard-bar-item')
    expect(rows).toHaveLength(3)
    expect(w.text()).toContain('课程 A')
    expect(w.text()).toContain('10 人学习')
    expect(w.text()).toContain('5 人学习')
    const bars = rows.map((row) => row.find('[aria-hidden="true"] > div').element as HTMLElement)
    expect(bars.map((bar) => bar.style.width)).toEqual(['100%', '50%', '0%'])
    expect(w.find('[aria-hidden="true"]').attributes('aria-hidden')).toBe('true')
  })

  it('支持显式 max，空列表显示空态', () => {
    const w = mount(DashboardBarList, {
      props: {
        max: 20,
        items: [{ label: '课程 A', value: 10 }]
      }
    })
    const bar = w.find('[aria-hidden="true"] > div').element as HTMLElement
    expect(bar.style.width).toBe('50%')

    const empty = mount(DashboardBarList, {
      props: { items: [], emptyText: '暂无课程学习数据' }
    })
    expect(empty.text()).toContain('暂无课程学习数据')
  })
})
