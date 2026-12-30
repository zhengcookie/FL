import { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Loader2, RefreshCw } from 'lucide-react'
import { toast } from 'sonner'
import { apiErrorMessage } from '@/api/client'
import { feedbackApi, type FeedbackDTO } from '@/api/feedback'
import { formatDateTime } from '@/lib/format'
import { useListState } from '@/hooks/use-list-state'
import { Page, PageHeader } from '@/components/page'
import { DataTable, type DataTableColumn } from '@/components/data-table'
import { PaginationBar } from '@/components/pagination-bar'
import { StatusBadge } from '@/components/status-badge'
import { Button } from '@/components/ui/button'
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { ImageGallery } from './image-gallery'
import { describeFeedbackStatus } from './ops-utils'

const STATUS_OPTIONS = [
  { value: 'all', label: '全部' },
  { value: 'pending', label: '待处理' },
  { value: 'handled', label: '已处理' },
] as const

export function FeedbackManagePage() {
  const list = useListState({ defaultPageSize: 20 })
  const queryClient = useQueryClient()
  const rawStatus = list.get('status', 'all')
  const status = rawStatus === 'pending' || rawStatus === 'handled' ? rawStatus : 'all'
  const [handlingId, setHandlingId] = useState<number | null>(null)

  const query = useQuery({
    queryKey: ['admin-feedback', status, list.page, list.pageSize],
    queryFn: () =>
      feedbackApi.list({
        page: list.page,
        page_size: list.pageSize,
        status: status === 'all' ? undefined : status,
      }),
    placeholderData: (previous) => previous,
  })

  async function markHandled(row: FeedbackDTO) {
    setHandlingId(row.id)
    try {
      await feedbackApi.markHandled(row.id)
      toast.success('已标记为已处理')
      await queryClient.invalidateQueries({ queryKey: ['admin-feedback'] })
    } catch (error) {
      toast.error(apiErrorMessage(error, '操作失败'))
    } finally {
      setHandlingId(null)
    }
  }

  const columns: DataTableColumn<FeedbackDTO>[] = [
    { id: 'created_at', header: '时间', cell: (row) => formatDateTime(row.created_at), className: 'w-44' },
    {
      id: 'submitter',
      header: '提交人',
      className: 'w-32',
      cell: (row) => row.username || (row.user_id != null ? `学员 #${row.user_id}` : '学员'),
    },
    {
      id: 'content',
      header: '反馈内容',
      cell: (row) => (
        <div className='space-y-1'>
          <p className='whitespace-pre-wrap break-words text-sm'>{row.content}</p>
          {row.contact && <p className='text-xs text-muted-foreground'>联系方式：{row.contact}</p>}
          <ImageGallery images={row.images} className='pt-1' />
        </div>
      ),
    },
    {
      id: 'status',
      header: '状态',
      className: 'w-24',
      cell: (row) => {
        const descriptor = describeFeedbackStatus(row.status)
        return <StatusBadge label={descriptor.label} tone={descriptor.tone} />
      },
    },
    {
      id: 'actions',
      header: '操作',
      className: 'w-32',
      cell: (row) =>
        row.status !== 'handled' ? (
          <Button
            variant='link'
            size='sm'
            className='h-auto px-2'
            disabled={handlingId === row.id}
            onClick={() => void markHandled(row)}
          >
            {handlingId === row.id && <Loader2 className='animate-spin' />}
            标记已处理
          </Button>
        ) : (
          <span className='text-muted-foreground'>—</span>
        ),
    },
  ]

  return (
    <Page>
      <PageHeader
        title='学员反馈'
        actions={
          <Button variant='outline' size='sm' onClick={() => void query.refetch()} disabled={query.isFetching}>
            <RefreshCw className={query.isFetching ? 'animate-spin' : ''} />刷新
          </Button>
        }
      />

      <DataTable<FeedbackDTO>
        rows={query.data?.items ?? []}
        columns={columns}
        getRowKey={(row) => row.id}
        loading={query.isPending}
        error={query.isError ? query.error : undefined}
        errorTitle='反馈加载失败'
        errorDescription={query.error ? apiErrorMessage(query.error, '网络或服务端异常，可重试') : undefined}
        onRetry={() => void query.refetch()}
        retrying={query.isFetching && !query.isPending}
        emptyTitle='暂无反馈'
        toolbar={
          <div className='flex items-center gap-2'>
            <span className='text-sm text-muted-foreground'>状态</span>
            <Select
              value={status}
              onValueChange={(value) => list.setParams({ status: value === 'all' ? null : value })}
            >
              <SelectTrigger size='sm' className='w-32' aria-label='状态筛选'>
                <SelectValue placeholder='状态' />
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  {STATUS_OPTIONS.map((option) => (
                    <SelectItem key={option.value} value={option.value}>{option.label}</SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>
          </div>
        }
      />
      <PaginationBar
        page={list.page}
        pageSize={list.pageSize}
        total={query.data?.total ?? 0}
        onPageChange={list.setPage}
        onPageSizeChange={list.setPageSize}
      />
    </Page>
  )
}
