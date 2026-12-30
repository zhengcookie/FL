import { useRef, useState, type Dispatch, type SetStateAction } from 'react'

export interface DirtyDraft<T> {
  draft: T[]
  original: T[]
  setDraft: Dispatch<SetStateAction<T[]>>
  setAll: (items: T[]) => void
  clear: () => void
  isDirty: (filter?: (item: T) => boolean) => boolean
  getDirty: (filter?: (item: T) => boolean) => T[]
  reset: (filter?: (item: T) => boolean) => void
}

/**
 * 就地编辑的脏草稿：original / draft 双副本 + dirty 检测 + 仅保存变更项 + 重置。
 * 与旧工作台 useDirtyDraft 保持同一套语义（含 filter 分区共享底层数组的场景）。
 */
export function useDirtyDraft<T>(options: {
  identity: (item: T) => string | number
  equals: (a: T, b: T) => boolean
}): DirtyDraft<T> {
  const optionsRef = useRef(options)
  optionsRef.current = options
  const [original, setOriginal] = useState<T[]>([])
  const [draft, setDraft] = useState<T[]>([])

  function setAll(items: T[]) {
    setOriginal(structuredClone(items))
    setDraft(structuredClone(items))
  }

  function clear() {
    setOriginal([])
    setDraft([])
  }

  function isDirty(filter?: (item: T) => boolean): boolean {
    const { identity, equals } = optionsRef.current
    const items = filter ? draft.filter(filter) : draft
    const base = filter ? original.filter(filter) : original
    if (items.length !== base.length) return true
    return items.some((item) => {
      const match = base.find((candidate) => identity(candidate) === identity(item))
      return !match || !equals(match, item)
    })
  }

  function getDirty(filter?: (item: T) => boolean): T[] {
    const { identity, equals } = optionsRef.current
    const items = filter ? draft.filter(filter) : draft
    return items.filter((item) => {
      const match = original.find((candidate) => identity(candidate) === identity(item))
      return !match || !equals(match, item)
    })
  }

  function reset(filter?: (item: T) => boolean) {
    if (!filter) {
      setDraft(structuredClone(original))
      return
    }
    const { identity } = optionsRef.current
    const originals = new Map(original.filter(filter).map((item) => [identity(item), structuredClone(item)]))
    setDraft((items) =>
      items.map((item) => (filter(item) ? (originals.get(identity(item)) ?? structuredClone(item)) : item)),
    )
  }

  return { draft, original, setDraft, setAll, clear, isDirty, getDirty, reset }
}
