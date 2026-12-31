import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { epLite } from '@/test/element-lite'
import UiSelect from '@/components/ui/UiSelect.vue'
import PracticeHistoryDrawer from '../PracticeHistoryDrawer.vue'

vi.mock('@/api/practiceMode', () => ({
  practiceModeApi: {
    getHistory: vi.fn(),
    getStats: vi.fn()
  }
}))

vi.mock('@/api/training', () => ({
  trainingApi: {
    getHistoricalCategories: vi.fn()
  }
}))

import { practiceModeApi } from '@/api/practiceMode'
import { trainingApi } from '@/api/training'

const RECORDS = [
  { id: 1, question_id: 7, question: { content: '叉车属于特种设备。' }, category_id: 9, is_correct: true, created_at: '2026-12-30T10:00:00+08:00' },
  { id: 2, question_id: 8, question: { content: '液压系统保养周期。' }, category_id: null, is_correct: false, created_at: '2026-12-29T09:30:00+08:00' }
]

beforeEach(() => {
  vi.mocked(trainingApi.getHistoricalCategories).mockResolvedValue({ categories: [{ id: 9, name: '维修' }] } as never)
  vi.mocked(practiceModeApi.getHistory).mockResolvedValue({ records: RECORDS, total: 2, page: 1, page_size: 20, pages: 1 } as never)
  vi.mocked(practiceModeApi.getStats).mockResolvedValue({ total: 2, correct: 1, accuracy: 50 } as never)
})

afterEach(() => {
  document.body.innerHTML = ''
})

describe('PracticeHistoryDrawer', () => {
  it('关闭时不请求，打开后懒加载统计与记录到抽屉', async () => {
    const w = mount(PracticeHistoryDrawer, { props: { modelValue: false }, global: { plugins: [epLite()] } })
    await flushPromises()
    expect(practiceModeApi.getHistory).not.toHaveBeenCalled()
    expect(trainingApi.getHistoricalCategories).not.toHaveBeenCalled()

    await w.setProps({ modelValue: true })
    await flushPromises()

    expect(trainingApi.getHistoricalCategories).toHaveBeenCalledTimes(1)
    expect(practiceModeApi.getHistory).toHaveBeenCalledWith({ category_id: 'all', page: 1, page_size: 20 })
    expect(practiceModeApi.getStats).toHaveBeenCalledWith('all')
    expect(document.body.textContent).toContain('作答次数')
    expect(document.body.textContent).toContain('答对')
    expect(document.body.textContent).toContain('叉车属于特种设备。')
    w.unmount()
  })

  it('切换分类后回第一页按新分类重查', async () => {
    const w = mount(PracticeHistoryDrawer, { props: { modelValue: true }, global: { plugins: [epLite()] } })
    await flushPromises()
    const select = w.findComponent(UiSelect)
    expect(select.exists()).toBe(true)
    await select.vm.$emit('update:modelValue', 9)
    await flushPromises()
    expect(practiceModeApi.getHistory).toHaveBeenLastCalledWith({ category_id: 9, page: 1, page_size: 20 })
    expect(practiceModeApi.getStats).toHaveBeenLastCalledWith(9)
    w.unmount()
  })

  it('空记录展示空态', async () => {
    vi.mocked(practiceModeApi.getHistory).mockResolvedValue({ records: [], total: 0, page: 1, page_size: 20, pages: 0 } as never)
    vi.mocked(practiceModeApi.getStats).mockResolvedValue({ total: 0, correct: 0, accuracy: 0 } as never)
    const w = mount(PracticeHistoryDrawer, { props: { modelValue: true }, global: { plugins: [epLite()] } })
    await flushPromises()
    expect(document.body.textContent).toContain('暂无练习记录')
    expect(document.body.textContent).toContain('作答次数')
    expect(document.body.textContent).toContain('全部分类')
    w.unmount()
  })

  it('总数超过页大小时显示分页', async () => {
    vi.mocked(practiceModeApi.getHistory).mockResolvedValue({ records: RECORDS, total: 25, page: 1, page_size: 20, pages: 2 } as never)
    const w = mount(PracticeHistoryDrawer, { props: { modelValue: true }, global: { plugins: [epLite()] } })
    await flushPromises()
    expect(document.body.querySelector('.el-pagination')).toBeTruthy()
    w.unmount()
  })
})
