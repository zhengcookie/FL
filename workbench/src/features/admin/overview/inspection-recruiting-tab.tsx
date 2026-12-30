import { useQuery } from '@tanstack/react-query'
import { RefreshCw } from 'lucide-react'
import { inspectionApi } from '@/api/inspection'
import type { ContactRequestRowDTO, RecruitResumeViewDTO } from '@/api/generated/inspection'
import { DataTable, type DataTableColumn } from '@/components/data-table'
import { PaginationBar } from '@/components/pagination-bar'
import { SectionCard } from '@/components/section-card'
import { StatusBadge } from '@/components/status-badge'
import { Button } from '@/components/ui/button'
import { useListState } from '@/hooks/use-list-state'
import { formatDateTime } from '@/lib/format'
import { describeContactRequest, type ContactRequestStatus } from '@/utils/contactRequestStatus'

function pageParam(raw: string): number {
  const value = Number(raw)
  return Number.isFinite(value) && value > 0 ? Math.floor(value) : 1
}

const VIEW_COLUMNS: DataTableColumn<RecruitResumeViewDTO>[] = [
  { id: 'recruiter', header: '招聘方', cell: (row) => <span className='tabular-nums'>{row.recruiter_id}</span> },
  { id: 'student', header: '学员', cell: (row) => <span className='tabular-nums'>{row.resume_user_id}</span> },
  { id: 'viewed_at', header: '查看时间', cell: (row) => formatDateTime(row.viewed_at) },
]

const REQUEST_COLUMNS: DataTableColumn<ContactRequestRowDTO>[] = [
  { id: 'recruiter', header: '招聘方', cell: (row) => <span className='tabular-nums'>{row.recruiter_id}</span> },
  { id: 'student', header: '学员', cell: (row) => <span className='tabular-nums'>{row.student_user_id}</span> },
  {
    id: 'status',
    header: '状态',
    cell: (row) => {
      const descriptor = describeContactRequest(row.status as ContactRequestStatus)
      return <StatusBadge label={descriptor.label} tone={descriptor.tone} />
    },
  },
  { id: 'created_at', header: '申请时间', cell: (row) => formatDateTime(row.created_at) },
]

export function InspectionRecruitingTab() {
  const list = useListState({ defaultPageSize: 20 })
  const viewsPage = pageParam(list.get('views_page', '1'))
  const requestsPage = pageParam(list.get('requests_page', '1'))

  const viewsQuery = useQuery({
    queryKey: ['admin', 'inspection', 'resume-views', viewsPage],
    queryFn: () => inspectionApi.resumeViews({ page: viewsPage, page_size: 20 }),
    placeholderData: (previous) => previous,
  })
  const requestsQuery = useQuery({
    queryKey: ['admin', 'inspection', 'contact-requests', requestsPage],
    queryFn: () => inspectionApi.contactRequests({ page: requestsPage, page_size: 20 }),
    placeholderData: (previous) => previous,
  })

  return (
    <div className='flex flex-col gap-4'>
      <SectionCard
        title='简历查看留痕'
        actions={(
          <Button size='sm' variant='outline' onClick={() => void viewsQuery.refetch()} disabled={viewsQuery.isFetching}>
            <RefreshCw className={viewsQuery.isFetching ? 'animate-spin' : undefined} />刷新
          </Button>
        )}
      >
        <DataTable
          rows={viewsQuery.data?.items ?? []}
          columns={VIEW_COLUMNS}
          getRowKey={(row) => row.id}
          loading={viewsQuery.isPending}
          error={viewsQuery.error}
          errorTitle='留痕加载失败'
          errorDescription='网络或服务端异常，可重试'
          onRetry={() => void viewsQuery.refetch()}
          retrying={viewsQuery.isFetching}
          emptyTitle='暂无数据'
          footer={(
            <PaginationBar
              page={viewsPage}
              pageSize={20}
              total={viewsQuery.data?.total ?? 0}
              onPageChange={(next) => list.setParams({ views_page: next <= 1 ? null : next }, false)}
            />
          )}
        />
      </SectionCard>

      <SectionCard
        title='联系方式申请记录'
        actions={(
          <Button size='sm' variant='outline' onClick={() => void requestsQuery.refetch()} disabled={requestsQuery.isFetching}>
            <RefreshCw className={requestsQuery.isFetching ? 'animate-spin' : undefined} />刷新
          </Button>
        )}
      >
        <DataTable
          rows={requestsQuery.data?.items ?? []}
          columns={REQUEST_COLUMNS}
          getRowKey={(row) => row.id}
          loading={requestsQuery.isPending}
          error={requestsQuery.error}
          errorTitle='申请记录加载失败'
          errorDescription='网络或服务端异常，可重试'
          onRetry={() => void requestsQuery.refetch()}
          retrying={requestsQuery.isFetching}
          emptyTitle='暂无数据'
          footer={(
            <PaginationBar
              page={requestsPage}
              pageSize={20}
              total={requestsQuery.data?.total ?? 0}
              onPageChange={(next) => list.setParams({ requests_page: next <= 1 ? null : next }, false)}
            />
          )}
        />
      </SectionCard>
    </div>
  )
}
