import { describe, expect, it, vi } from 'vitest'
import { ref } from 'vue'
import { useAsyncPage } from '@/composables/useAsyncPage'

function deferred<T>() {
  let resolve!: (value: T) => void
  const promise = new Promise<T>((r) => { resolve = r })
  return { promise, resolve }
}

describe('useAsyncPage 首屏与刷新稳定性', () => {
  it('首屏才显示 firstLoading；成功后的 reset 保留旧内容且不闪骨架', async () => {
    const items = ref<number[]>([])
    const d1 = deferred<number[]>()
    const load = vi.fn().mockReturnValueOnce(d1.promise)
    const { run, reset, loading, firstLoading, hasLoaded } = useAsyncPage(load, {
      credentialScoped: false,
      itemsRef: items,
      apply: (res: number[]) => { items.value = res }
    })
    expect(firstLoading.value).toBe(false)
    const p = run()
    expect(loading.value).toBe(true)
    expect(firstLoading.value).toBe(true)
    expect(hasLoaded.value).toBe(false)
    d1.resolve([1])
    await p
    expect(loading.value).toBe(false)
    expect(firstLoading.value).toBe(false)
    expect(hasLoaded.value).toBe(true)
    expect(items.value).toEqual([1])

    const d2 = deferred<number[]>()
    load.mockReturnValueOnce(d2.promise)
    const p2 = reset()
    expect(loading.value).toBe(true)
    expect(firstLoading.value).toBe(false)
    expect(items.value).toEqual([1])
    d2.resolve([2])
    await p2
    expect(items.value).toEqual([2])
  })
})
