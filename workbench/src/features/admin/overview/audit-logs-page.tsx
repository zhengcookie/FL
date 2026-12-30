import { Fragment, useEffect, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { ChevronDown, ChevronRight } from 'lucide-react'
import { adminApi } from '@/api/admin'
import { EmptyState, PageError, TableSkeleton } from '@/components/feedback-states'
import { Page, PageHeader } from '@/components/page'
import { PaginationBar } from '@/components/pagination-bar'
import { SectionCard } from '@/components/section-card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { useListState } from '@/hooks/use-list-state'
import { formatDateTime } from '@/lib/format'
import { describeRole } from './format'

export function AuditLogsPage() {
  const list = useListState({ defaultPageSize: 20 })
  const role = list.get('role')
  const keyword = list.get('keyword')
  const [keywordDraft, setKeywordDraft] = useState(keyword)
  const [expanded, setExpanded] = useState<Set<number>>(() => new Set())

  useEffect(() => {
    setKeywordDraft(keyword)
  }, [keyword])

  const query = useQuery({
    queryKey: ['admin', 'audit-logs', list.page, list.pageSize, role, keyword],
    queryFn: () => adminApi.listAuditLogs({
      page: list.page,
      page_size: list.pageSize,
      role: role || undefined,
      keyword: keyword || undefined,
    }),
    placeholderData: (previous) => previous,
  })
  const rows = query.data?.items ?? []
  const total = query.data?.total ?? 0

  function toggleRow(id: number) {
    setExpanded((previous) => {
      const next = new Set(previous)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  function applySearch() {
    const next = keywordDraft.trim()
    if (next === keyword) {
      void query.refetch()
      return
    }
    list.setParams({ keyword: next || null })
  }

  function applyRole(value: string) {
    const next = value === 'all' ? '' : value
    if (next === role) {
      void query.refetch()
      return
    }
    list.setParams({ role: next || null })
  }

  return (
    <Page>
      <PageHeader title='审计日志' />
      <SectionCard contentClassName='flex flex-col gap-4'>
        <div className='flex flex-wrap items-center gap-2'>
          <Select value={role || 'all'} onValueChange={applyRole}>
            <SelectTrigger className='w-[130px]' aria-label='角色'>
              <SelectValue placeholder='角色' />
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                <SelectItem value='all'>全部角色</SelectItem>
                <SelectItem value='admin'>{describeRole('admin')}</SelectItem>
                <SelectItem value='tutor'>{describeRole('tutor')}</SelectItem>
              </SelectGroup>
            </SelectContent>
          </Select>
          <Input
            value={keywordDraft}
            onChange={(event) => setKeywordDraft(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter') applySearch()
            }}
            placeholder='搜索操作内容或操作人'
            className='w-[220px]'
            aria-label='搜索操作内容或操作人'
          />
          <Button onClick={applySearch}>查询</Button>
        </div>

        {query.isError ? (
          <PageError
            title='日志加载失败'
            description='网络或服务端异常，可重试'
            onRetry={() => void query.refetch()}
            retrying={query.isFetching}
          />
        ) : query.isPending ? (
          <div className='rounded-lg border'>
            <TableSkeleton columns={6} />
          </div>
        ) : rows.length === 0 ? (
          <EmptyState title='暂无数据' />
        ) : (
          <div className='overflow-hidden rounded-lg border'>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className='w-10' />
                  <TableHead>时间</TableHead>
                  <TableHead>操作人</TableHead>
                  <TableHead>角色</TableHead>
                  <TableHead>操作内容</TableHead>
                  <TableHead className='text-center'>结果</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((row) => {
                  const open = expanded.has(row.id)
                  return (
                    <Fragment key={row.id}>
                      <TableRow>
                        <TableCell>
                          <Button
                            variant='ghost'
                            size='icon'
                            className='size-7'
                            aria-label={open ? '收起详情' : '展开详情'}
                            aria-expanded={open}
                            onClick={() => toggleRow(row.id)}
                          >
                            {open ? <ChevronDown /> : <ChevronRight />}
                          </Button>
                        </TableCell>
                        <TableCell>{formatDateTime(row.created_at)}</TableCell>
                        <TableCell>{row.actor_name}</TableCell>
                        <TableCell>{describeRole(row.actor_role)}</TableCell>
                        <TableCell className='max-w-[360px] truncate' title={row.action}>{row.action}</TableCell>
                        <TableCell className='text-center'>{row.status < 400 ? '成功' : '失败'}</TableCell>
                      </TableRow>
                      {open && (
                        <TableRow className='hover:bg-transparent'>
                          <TableCell colSpan={6} className='bg-muted/40 whitespace-normal'>
                            <pre className='max-h-72 overflow-auto rounded-md p-3 text-xs text-muted-foreground'>
                              {JSON.stringify(row.detail || {}, null, 2)}
                            </pre>
                          </TableCell>
                        </TableRow>
                      )}
                    </Fragment>
                  )
                })}
              </TableBody>
            </Table>
          </div>
        )}

        <PaginationBar
          page={list.page}
          pageSize={list.pageSize}
          total={total}
          onPageChange={list.setPage}
          onPageSizeChange={list.setPageSize}
        />
      </SectionCard>
    </Page>
  )
}
