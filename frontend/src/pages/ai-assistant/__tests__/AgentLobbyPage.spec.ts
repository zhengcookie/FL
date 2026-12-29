// 智能体大厅（AgentLobbyPage）spec。
//
// 大厅是三个智能体的唯一入口（聊天页内只能「返回大厅」），本 spec 锁三件事：
//   ① 卡片按生成物 AI_AGENTS 渲染（标题/描述/登录要求）并带上手写展示数据（图标 + 示例问句）；
//   ② 点示例问句 = 进入该智能体并把这句话预填进输入框（query.prompt），**不直接发消息**；
//   ③ 独立布局必须自带主题入口与登录入口（ui-conventions.md「主题切换入口要覆盖所有布局」）。
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { reactive } from 'vue'
import { epLite } from '@/test/element-lite'
import { testRouter } from '@/test/router'
import { AI_AGENTS } from '@/config/aiFeatures'
import { aiAgentUI } from '@/config/aiAgentUI'

const elMessage = vi.hoisted(() => ({ warning: vi.fn(), error: vi.fn(), success: vi.fn() }))
vi.mock('element-plus', () => ({ ElMessage: elMessage }))

const auth = vi.hoisted(() => ({ store: undefined as unknown }))
vi.mock('@/stores/auth', () => ({ useAuthStore: () => auth.store }))
const aiApi = vi.hoisted(() => ({ listAgentAvailability: vi.fn() }))
vi.mock('@/api/aiAssistant', () => ({ aiAssistantApi: aiApi }))
vi.mock('@/stores/theme', () => ({
  useThemeStore: () => ({ mode: 'system', resolved: 'light', setMode: vi.fn(), cycle: vi.fn() })
}))
vi.mock('@/utils/themeReveal', () => ({ revealThemeFrom: vi.fn() }))

import AgentLobbyPage from '../AgentLobbyPage.vue'

const router = testRouter()

function availabilityWith(overrides: Partial<Record<(typeof AI_AGENTS)[number]['key'], boolean>> = {}) {
  return AI_AGENTS.map(agent => ({ key: agent.key, model_configured: overrides[agent.key] ?? true }))
}

function mountPage() {
  return mount(AgentLobbyPage, { global: { plugins: [epLite(), router] } })
}

beforeEach(async () => {
  auth.store = reactive({ isLoggedIn: false, userInfo: {} })
  aiApi.listAgentAvailability.mockResolvedValue(availabilityWith())
  await router.push('/agents')
  await router.isReady()
})

describe('智能体卡片', () => {
  it('按 AI_AGENTS 渲染三张卡：标题、描述与登录要求标识', () => {
    const w = mountPage()
    const cards = w.findAll('nav[aria-label="智能体"] article')
    expect(cards).toHaveLength(AI_AGENTS.length)
    for (const [i, agent] of AI_AGENTS.entries()) {
      expect(cards[i].text()).toContain(agent.title)
      expect(cards[i].text()).toContain(agent.description)
      expect(cards[i].text()).toContain(agent.requires_auth ? '需登录' : '免登录')
    }
  })

  it('卡片链接指向描述符表派生的具名位置（不手拼路径）', () => {
    const w = mountPage()
    const hrefs = w.findAll('nav[aria-label="智能体"] a').map(a => a.attributes('href'))
    expect(hrefs).toEqual(['/agents/valuation', '/agents/general', '/agents/diagnosis'])
  })

  it('每张卡的图标取自手写展示数据（注册表语义名）', () => {
    const w = mountPage()
    const icons = w.findAll('nav[aria-label="智能体"] article svg')
    expect(icons).toHaveLength(AI_AGENTS.length)
    // UiIcon 渲染出的 svg 是装饰性图形（aria-hidden），名字由注册表决定
    for (const icon of icons) expect(icon.attributes('aria-hidden')).toBe('true')
    expect(Object.keys(aiAgentUI).sort()).toEqual(AI_AGENTS.map(a => a.key).sort())
  })

  it('示例问句按展示数据渲染，长句带 title 兜底', () => {
    const w = mountPage()
    const buttons = w.findAll('nav[aria-label="智能体"] article button')
    const expected = AI_AGENTS.flatMap(agent => aiAgentUI[agent.key].examples)
    expect(buttons).toHaveLength(expected.length)
    expect(buttons.map(b => b.attributes('title'))).toEqual(expected)
    expect(w.find('nav[aria-label="智能体"] a button').exists()).toBe(false)
  })
})

describe('模型服务未配置提示', () => {
  it('只有接口明确未配置的智能体卡片显示提示，入口与示例问句仍可用', async () => {
    aiApi.listAgentAvailability.mockResolvedValue(availabilityWith({ general: false }))
    const w = mountPage()
    await flushPromises()
    const cards = w.findAll('nav[aria-label="智能体"] article')
    expect(cards).toHaveLength(AI_AGENTS.length)
    const generalIndex = AI_AGENTS.findIndex(agent => agent.key === 'general')
    for (const [i, card] of cards.entries()) {
      if (i === generalIndex) expect(card.text()).toContain('模型服务未配置，暂无法对话')
      else expect(card.text()).not.toContain('模型服务未配置')
    }
    const general = cards[generalIndex]
    expect(general.find('a').attributes('href')).toBe('/agents/general')
    for (const button of general.findAll('button')) expect(button.attributes('disabled')).toBeUndefined()
    expect(aiApi.listAgentAvailability).toHaveBeenCalledTimes(1)
  })

  it('全部已配置时不显示提示', async () => {
    const w = mountPage()
    await flushPromises()
    expect(w.find('nav[aria-label="智能体"]').text()).not.toContain('模型服务未配置')
  })

  it('请求未返回时不提前显示提示，返回后才更新', async () => {
    let resolveRows!: (rows: ReturnType<typeof availabilityWith>) => void
    aiApi.listAgentAvailability.mockReturnValue(new Promise(resolve => { resolveRows = resolve }))
    const w = mountPage()
    expect(w.find('nav[aria-label="智能体"]').text()).not.toContain('模型服务未配置')
    resolveRows(availabilityWith({ valuation: false }))
    await flushPromises()
    const cards = w.findAll('nav[aria-label="智能体"] article')
    expect(cards[0].text()).toContain('模型服务未配置，暂无法对话')
    expect(cards[1].text()).not.toContain('模型服务未配置')
  })

  it('请求失败按未知处理：不误报、不阻断卡片与示例问句', async () => {
    aiApi.listAgentAvailability.mockRejectedValue(new Error('network down'))
    const w = mountPage()
    await flushPromises()
    expect(w.find('nav[aria-label="智能体"]').text()).not.toContain('模型服务未配置')
    expect(w.findAll('nav[aria-label="智能体"] article')).toHaveLength(AI_AGENTS.length)
    const push = vi.spyOn(router, 'push')
    await w.findAll('nav[aria-label="智能体"] article button')[0].trigger('click')
    expect(push).toHaveBeenCalledTimes(1)
    push.mockRestore()
  })
})

describe('点示例问句', () => {
  it('进入该智能体并带上 query.prompt（不自动发消息）', async () => {
    const w = mountPage()
    const push = vi.spyOn(router, 'push')
    const first = w.findAll('nav[aria-label="智能体"] article button')[0]
    await first.trigger('click')
    expect(push).toHaveBeenCalledTimes(1)
    expect(push.mock.calls[0][0]).toEqual({
      name: 'ValuationConversation',
      query: { prompt: aiAgentUI.valuation.examples[0] }
    })
  })

  it('点的是通用助手那句时，落点是通用助手而不是残值', async () => {
    const w = mountPage()
    const push = vi.spyOn(router, 'push')
    const general = w.findAll('nav[aria-label="智能体"] article')[1].findAll('button')[0]
    await general.trigger('click')
    const target = push.mock.calls.at(-1)?.[0] as { name: string; query: Record<string, string> }
    expect(target.name).toBe('AIGeneral')
    expect(target.query).toEqual({ prompt: aiAgentUI.general.examples[0] })
  })
})

describe('大厅自身的入口', () => {
  it('顶栏有主题切换入口（独立布局必须自带）', () => {
    const w = mountPage()
    expect(w.find('button[aria-label="切换主题"]').exists()).toBe(true)
  })

  it('未登录显示登录入口（回跳本大厅），登录后显示昵称并链到个人资料', async () => {
    const guest = mountPage()
    const login = guest.findAll('header a').find(a => a.text() === '登录')
    expect(login).toBeTruthy()
    const target = router.resolve(login!.attributes('href')!)
    expect(target.name).toBe('Login')
    expect(target.query.redirect).toBe('/agents')

    auth.store = reactive({ isLoggedIn: true, userInfo: { username: '张三' } })
    const logged = mountPage()
    await flushPromises()
    expect(logged.text()).toContain('张三')
    expect(logged.findAll('header a').map(a => a.attributes('href'))).toContain('/training/profile')
  })
})
