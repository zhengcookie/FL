import { useQuery } from '@tanstack/react-query'
import { recruitApi, type RecruitContactRequest } from '@/api/recruit'
import { useListState } from '@/hooks/use-list-state'
import { Page, PageHeader } from '@/components/page'
import { DataTable, type DataTableColumn } from '@/components/data-table'
import { PaginationBar } from '@/components/pagination-bar'
import { StatusBadge } from '@/components/status-badge'
import { formatDateTime } from '@/lib/format'
import { describeContactRequest } from '@/utils/contactRequestStatus'
import { recruitKeys } from './api'

const columns: DataTableColumn<RecruitContactRequest>[] = [
  {
    id: 'student',
    header: '学员',
    cell: (item) => <span className='font-medium'>学员 ID：{item.student_user_id}</span>,
  },
  {
    id: 'status',
    header: '状态',
    headerClassName: 'w-[120px]',
    cell: (item) => {
      const status = describeContactRequest(item.status)
      return <StatusBadge label={status.label} tone={status.tone} />
    },
  },
  {
    id: 'message',
    header: '附言',
    cell: (item) => <span className='text-muted-foreground'>{item.message || '—'}</span>,
  },
  {
    id: 'created',
    header: '申请时间',
    headerClassName: 'w-[180px]',
    cell: (item) => formatDateTime(item.created_at),
  },
]

export function RecruitRequestsPage() {
  const { page, pageSize, setPage, setPageSize } = useListState({ defaultPageSize: 20 })
  const clampedPageSize = Math.min(pageSize, 50)
  const listQuery = useQuery({
    queryKey: [...recruitKeys.requests, page, clampedPageSize],
    queryFn: () => recruitApi.listMyRequests({ page, page_size: clampedPageSize }),
    placeholderData: (previous) => previous,
  })
  const items = listQuery.data?.items ?? []
  const total = listQuery.data?.total ?? 0

  return (
    <Page>
      <PageHeader title='我的申请' />
      <DataTable
        rows={items}
        columns={columns}
        getRowKey={(row) => row.id}
        loading={listQuery.isFetching}
        error={listQuery.isError ? listQuery.error : undefined}
        errorTitle='申请记录加载失败'
        errorDescription='网络或服务端异常，可重试'
        onRetry={() => void listQuery.refetch()}
        retrying={listQuery.isFetching}
        emptyTitle='暂无申请记录'
        footer={
          total > 0 ? (
            <PaginationBar
              page={page}
              pageSize={clampedPageSize}
              total={total}
              onPageChange={setPage}
              onPageSizeChange={(value) => setPageSize(value > 50 ? 50 : value)}
            />
          ) : undefined
        }
      />
    </Page>
  )
}
