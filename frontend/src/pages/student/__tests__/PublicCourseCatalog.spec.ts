import { flushPromises, mount } from '@vue/test-utils'
import { createPinia } from 'pinia'
import { describe, expect, it, vi } from 'vitest'
import { courseApi } from '@/api/course'
import { trainingApi } from '@/api/training'
import { testRouter } from '@/test/router'
import PublicCourseCatalog from '../PublicCourseCatalog.vue'

vi.mock('@/api/student', () => ({ studentApi: { getStudentCourses: vi.fn().mockResolvedValue({ courses: [{ course_id: 18, course_name: '已学课程' }] }) } }))
vi.mock('@/api/course', () => ({ courseApi: { getPublicCourses: vi.fn() } }))
vi.mock('@/api/training', () => ({ trainingApi: { getCategories: vi.fn() } }))

describe('学员课程目录', () => {
  it('从地址读取一级分类，切换分类后回到第一页', async () => {
    vi.mocked(trainingApi.getCategories).mockResolvedValue({ categories: [{ id: 4, name: '维修' }, { id: 5, name: '安全' }] })
    vi.mocked(courseApi.getPublicCourses).mockResolvedValue({
      courses: [{ course_id: 17, name: '电路维修', description: '', cover_image: '', category: { id: 4, name: '维修' } }],
      page: 1, pages: 1, total: 1
    })
    const router = testRouter()
    await router.push('/training/courses?category_id=4')
    const wrapper = mount(PublicCourseCatalog, {
      global: { plugins: [router, createPinia()], stubs: { UiSelect: true, UiTag: true } }
    })
    try {
      await flushPromises()
      expect(courseApi.getPublicCourses).toHaveBeenLastCalledWith({ category_id: 4, page: 1, filter: undefined })
      const card = wrapper.get('a[href="/training/course/17"]')
      expect(card.text()).toContain('电路维修')
      expect(card.get('img').attributes('src')).toContain('workshop-1')
      expect(card.find('.cc-cover-placeholder').exists()).toBe(false)
      expect(wrapper.get('a[href="/training/course/18#learn-0"]').text()).toContain('已学课程')

      await wrapper.get('[aria-label="课程分类"] button[aria-haspopup="dialog"]').trigger('click')
      await flushPromises()
      const option = Array.from(document.querySelectorAll('[data-study-choices-panel] button')).find(button => button.textContent?.trim() === '安全')
      expect(option).toBeTruthy()
      option!.dispatchEvent(new MouseEvent('click', { bubbles: true }))
      await flushPromises()
      expect(router.currentRoute.value.query.category_id).toBe('5')
      expect(courseApi.getPublicCourses).toHaveBeenLastCalledWith({ category_id: 5, page: 1, filter: undefined })
    } finally {
      wrapper.unmount()
    }
  })

  it('地址里的 page 变化会同步加载对应页（外壳不再因 query 重挂）', async () => {
    vi.mocked(trainingApi.getCategories).mockResolvedValue({ categories: [] })
    vi.mocked(courseApi.getPublicCourses).mockImplementation(async (params: { page?: number }) => ({
      courses: [{ course_id: params.page === 2 ? 22 : 21, name: params.page === 2 ? '第二页课程' : '第一页课程', description: '', cover_image: '', category: { id: 4, name: '维修' } }],
      page: params.page ?? 1,
      pages: 3,
      total: 40
    }))
    const router = testRouter()
    await router.push('/training/courses?page=1')
    const wrapper = mount(PublicCourseCatalog, {
      global: { plugins: [router, createPinia()], stubs: { UiSelect: true, UiTag: true } }
    })
    try {
      await flushPromises()
      expect(courseApi.getPublicCourses).toHaveBeenLastCalledWith(expect.objectContaining({ page: 1 }))
      await router.push('/training/courses?page=2')
      await flushPromises()
      expect(courseApi.getPublicCourses).toHaveBeenLastCalledWith(expect.objectContaining({ page: 2 }))
      expect(wrapper.text()).toContain('第二页课程')
    } finally {
      wrapper.unmount()
    }
  })
})
