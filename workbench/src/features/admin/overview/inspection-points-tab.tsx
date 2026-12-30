import { useEffect, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { RefreshCw } from 'lucide-react'
import { inspectionApi } from '@/api/inspection'
import type { PointsLedgerItem } from '@/api/generated/inspection'
import { DataTable, type DataTableColumn } from '@/components/data-table'
import { PaginationBar } from '@/components/pagination-bar'
import { SectionCard } from '@/components/section-card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { useListState } from '@/hooks/use-list-state'
import { formatDateTime } from '@/lib/format'

const REF_QUANTIFIER: Record<string, string> = {
  forum_topic: '帖',
  task: '任务',
  course: '课程',
  shop: '商品',
  real_exam_paper: '商品',
  ai_chat: 'AI 对话',
  admin: '罚分',
  rollback: '回收',
}

function refLabel(refType: string): string {
  return REF_QUANTIFIER[refType] || '引用'
}

function pageParam(raw: string): number {
  const value = Number(raw)
  return Number.isFinite(value) && value > 0 ? Math.floor(value) : 1
}

const REASON_OPTIONS = [
  { label: '答主被采纳', value: 'accepted_bonus' },
  { label: '楼主采纳', value: 'accept_action' },
  { label: '违规回收', value: 'rollback' },
]

const COLUMNS: DataTableColumn<PointsLedgerItem>[] = [
  { id: 'user', header: '用户', cell: (row) => <span className='tabular-nums'>{row.user_id}</span> },
  { id: 'reason', header: '原因', cell: (row) => row.reason },
  { id: 'delta', header: '分值', cell: (row) => <span className='tabular-nums'>{row.delta} 分</span> },
  { id: 'ref', header: '引用', cell: (row) => `${refLabel(row.ref_type)} ${row.ref_id}` },
  { id: 'created', header: '时间', cell: (row) => formatDateTime(row.created_at) },
]

export function InspectionPointsTab() {
  const list = useListState({ defaultPageSize: 10 })
  const domain = list.get('domain', 'forum_topic') === 'all' ? 'all' : 'forum_topic'
  const reason = list.get('reason')
  const userId = list.get('user_id')
  const page = pageParam(list.get('ledger_page', '1'))
  const rawSize = Number(list.get('ledger_size', '10'))
  const pageSize = Number.isFinite(rawSize) && rawSize > 0 ? Math.min(Math.floor(rawSize), 100) : 10
  const [userDraft, setUserDraft] = useState(userId)

  useEffect(() => {
    setUserDraft(userId)
  }, [userId])

  const query = useQuery({
    queryKey: ['admin', 'inspection', 'points-ledger', page, pageSize, domain, reason, userId],
    queryFn: () => inspectionApi.pointsLedger({
      page,
      page_size: pageSize,
      ...(domain === 'forum_topic' ? { ref_type: 'forum_topic' } : {}),
      ...(reason ? { reason } : {}),
      ...(userId ? { user_id: userId } : {}),
    }),
    placeholderData: (previous) => previous,
  })
  const rows = query.data?.items ?? []
  const total = query.data?.total ?? 0

  function applyPage(next: number) {
    list.setParams({ ledger_page: next <= 1 ? null : next }, false)
  }

  function applySize(next: number) {
    list.setParams({ ledger_size: next === 10 ? null : next, ledger_page: null }, false)
  }

  function applyUser() {
    const next = userDraft.trim()
    if (next === userId) {
      void query.refetch()
      return
    }
    list.setParams({ user_id: next || null, ledger_page: null }, false)
  }

  function applyDomain(value: string) {
    if (value === domain) return
    list.setParams({ domain: value === 'all' ? 'all' : null, ledger_page: null }, false)
  }

  function applyReason(value: string) {
    const next = value === 'all' ? '' : value
    if (next === reason) return
    list.setParams({ reason: next || null, ledger_page: null }, false)
  }

  const toolbar = (
    <div className='flex flex-wrap items-center gap-2'>
      <span className='text-sm font-semibold text-foreground'>问答积分流水</span>
      <Select value={domain} onValueChange={applyDomain}>
        <SelectTrigger className='w-[176px]' aria-label='业务域'>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectGroup>
            <SelectItem value='forum_topic'>问答域</SelectItem>
            <SelectItem value='all'>跨业务域全量</SelectItem>
          </SelectGroup>
        </SelectContent>
      </Select>
      <Select value={reason || 'all'} onValueChange={applyReason}>
        <SelectTrigger className='w-[160px]' aria-label='按原因筛选'>
          <SelectValue placeholder='按原因筛选' />
        </SelectTrigger>
        <SelectContent>
          <SelectGroup>
            <SelectItem value='all'>按原因筛选</SelectItem>
            {REASON_OPTIONS.map((option) => (
              <SelectItem key={option.value} value={option.value}>{option.label}</SelectItem>
            ))}
          </SelectGroup>
        </SelectContent>
      </Select>
      <Input
        value={userDraft}
        onChange={(event) => setUserDraft(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === 'Enter') applyUser()
        }}
        onBlur={() => {
          if (userDraft.trim() !== userId) applyUser()
        }}
        placeholder='按用户ID过滤'
        className='w-[160px]'
        aria-label='按用户ID过滤'
      />
      <Button size='sm' variant='outline' onClick={applyUser} disabled={query.isFetching}>
        <RefreshCw className={query.isFetching ? 'animate-spin' : undefined} />刷新
      </Button>
    </div>
  )

  return (
    <SectionCard contentClassName='flex flex-col gap-4'>
      <DataTable
        toolbar={toolbar}
        rows={rows}
        columns={COLUMNS}
        getRowKey={(row) => row.id}
        loading={query.isPending}
        error={query.error}
        errorTitle='流水加载失败'
        errorDescription='网络或服务端异常，可重试'
        onRetry={() => void query.refetch()}
        retrying={query.isFetching}
        emptyTitle='暂无数据'
        footer={
          <PaginationBar
            page={page}
            pageSize={pageSize}
            total={total}
            onPageChange={applyPage}
            onPageSizeChange={applySize}
          />
        }
      />
    </SectionCard>
  )
}
