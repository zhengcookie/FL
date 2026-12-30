import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { epLite } from '@/test/element-lite'
import StudentNotifications from '@/components/student/StudentNotifications.vue'
import { notificationApi } from '@/api/notification'

vi.mock('@/api/notification', () => ({
  notificationApi: { list: vi.fn(), unreadCount: vi.fn(), markRead: vi.fn(), markAllRead: vi.fn() }
}))
vi.mock('@/stores/auth', () => ({ useAuthStore: () => ({ refreshUserInfo: vi.fn() }) }))
vi.mock('vue-router', () => ({ useRouter: () => ({ push: vi.fn() }) }))

function mountPanel() {
  return mount(StudentNotifications, {
    global: {
      plugins: [epLite()],
      stubs: {
        ElPopover: {
          props: ['visible'],
          emits: ['show', 'update:visible'],
          watch: { visible(value: boolean) { if (value) this.$emit('show') } },
          template: '<div><slot name="reference" /><slot /></div>'
        }
      }
    }
  })
}

let wrapper: ReturnType<typeof mountPanel>

beforeEach(async () => {
  vi.resetAllMocks()
  vi.mocked(notificationApi.unreadCount).mockResolvedValue({ count: 2 })
  vi.mocked(notificationApi.list).mockImplementation(async ({ page = 1 }) => ({
    page, pages: 2, total: 11, unread_count: 2,
    items: [{ id: page, title: '通知' + page, content: '审核进度', type: 'profile_review', is_read: false, link: '', created_at: '2026-12-30T02:00:00Z' }]
  }))
  wrapper = mountPanel()
  await wrapper.get('[aria-label="通知"]').trigger('keydown', { key: 'ArrowDown' })
  await flushPromises()
})

afterEach(() => wrapper.unmount())

describe('学员消息通知', () => {
  it('单条已读失败保留未读数，重试成功后扣减', async () => {
    vi.mocked(notificationApi.markRead).mockRejectedValueOnce(new Error('离线')).mockResolvedValueOnce(null)
    await wrapper.get('.u074-row').trigger('click')
    await flushPromises()
    expect(wrapper.text()).toContain('2 条未读')
    await wrapper.get('.u074-row').trigger('click')
    await flushPromises()
    expect(wrapper.text()).toContain('1 条未读')
  })

  it('翻页后全部已读并用 Escape 收起', async () => {
    await wrapper.findAll('button').find(item => item.text() === '下一页')!.trigger('click')
    await flushPromises()
    expect(wrapper.text()).toContain('通知2')
    await wrapper.findAll('button').find(item => item.text() === '全部已读')!.trigger('click')
    await flushPromises()
    expect(notificationApi.markAllRead).toHaveBeenCalledOnce()
    expect(wrapper.text()).not.toContain('未读')
    await wrapper.get('section').trigger('keydown', { key: 'Escape' })
    expect(wrapper.find('section').exists()).toBe(false)
  })
})
