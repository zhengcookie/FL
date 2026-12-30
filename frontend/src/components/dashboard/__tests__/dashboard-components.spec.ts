import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'
import { epLite } from '@/test/element-lite'
import DashboardList from '../DashboardList.vue'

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
})