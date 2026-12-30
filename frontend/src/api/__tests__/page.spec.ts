// 分页容器归位锁（ADR-0060 决策 6 / 票 6）。
//
// `toPage` 的兜底口径逐字锁住（行缺失 / total 非有限值 → [] 与 0）——当年 17 处页面手抄里的
// `|| []` / `|| 0` 现在只有这一份实现。旧管理端页面迁出后，页面侧不再有 useAdminTable
// 的 fetch adapter 手抄锁面（其专用 composable 已随旧工作台删除）。
import { describe, it, expect } from 'vitest'
import { toPage } from '../page'

describe('toPage：分页容器的唯一归一处（票 6）', () => {
  it('正常负载：行与总数原样进容器', () => {
    expect(toPage([{ id: 1 }], 42)).toEqual({ items: [{ id: 1 }], total: 42 })
  })

  it('键方言在调用方就地消解：本函数只收行数组与总数', () => {
    const generated = { topics: [{ id: 7 }], page: 1, pages: 3, total: 21 }
    expect(toPage(generated.topics, generated.total)).toEqual({ items: [{ id: 7 }], total: 21 })
  })

  it('兜底与归位前的 `|| []` / `|| 0` 等价：null / undefined / 整段缺失都收成 [] 与 0', () => {
    expect(toPage(undefined, undefined)).toEqual({ items: [], total: 0 })
    expect(toPage(null, null)).toEqual({ items: [], total: 0 })
    // 后端把 items 显式回成 null 的域（AuditLogPageResult 就是 'AuditLog[] | null'）
    expect(toPage(null, 0)).toEqual({ items: [], total: 0 })
  })

  it('total 为 0 是真的 0，不被当成「缺失」；非有限值（NaN）按 0 收', () => {
    expect(toPage([{ id: 1 }], 0)).toEqual({ items: [{ id: 1 }], total: 0 })
    expect(toPage([], Number.NaN)).toEqual({ items: [], total: 0 })
  })

  it('非数组的行载荷不塞进容器（items 恒为 T[]，页面可直接迭代）', () => {
    const forged = toPage('不是数组' as unknown as unknown[], 3)
    expect(forged.items).toEqual([])
  })
})