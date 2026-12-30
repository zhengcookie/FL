import { useMemo } from 'react'
import { useNavigate, useRouterState } from '@tanstack/react-router'

export interface ListStateOptions {
  defaultPageSize?: number
}

/** 把分页与筛选参数放在 URL 上，刷新/返回/分享链接可以恢复。 */
export function useListState(options: ListStateOptions = {}) {
  const defaultPageSize = options.defaultPageSize ?? 10
  const pathname = useRouterState({ select: (state) => state.location.pathname })
  const searchStr = useRouterState({ select: (state) => state.location.searchStr })
  const navigate = useNavigate()
  const params = useMemo(() => new URLSearchParams(searchStr), [searchStr])
  const rawPage = Number(params.get('page') ?? '1')
  const rawSize = Number(params.get('page_size') ?? String(defaultPageSize))
  const page = Number.isFinite(rawPage) && rawPage > 0 ? Math.floor(rawPage) : 1
  const pageSize = Number.isFinite(rawSize) && rawSize > 0 ? Math.min(Math.floor(rawSize), 100) : defaultPageSize

  const get = (key: string, fallback = ''): string => params.get(key) ?? fallback
  const has = (key: string): boolean => params.has(key)

  function setParams(patch: Record<string, string | number | null | undefined>, resetPage = true) {
    const next = new URLSearchParams(params)
    for (const [key, value] of Object.entries(patch)) {
      if (value === null || value === undefined || value === '') next.delete(key)
      else next.set(key, String(value))
    }
    if (resetPage && !('page' in patch)) next.delete('page')
    const query = next.toString()
    navigate({ href: pathname + (query ? '?' + query : ''), replace: true })
  }

  return {
    page,
    pageSize,
    get,
    has,
    setParams,
    setPage: (nextPage: number) => setParams({ page: nextPage <= 1 ? null : nextPage }, false),
    setPageSize: (nextSize: number) => setParams({ page_size: nextSize === defaultPageSize ? null : nextSize, page: null }),
  }
}
