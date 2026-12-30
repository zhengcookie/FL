import { useState } from 'react'
import { useParams } from '@tanstack/react-router'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { apiErrorMessage } from '@/api/client'
import { jobApi, type JobApplication } from '@/api/job'
import { useListState } from '@/hooks/use-list-state'
import { Page, PageHeader } from '@/components/page'
import { DataTable, type DataTableColumn } from '@/components/data-table'
import { PaginationBar } from '@/components/pagination-bar'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { AppLink } from '@/components/app-link'
import { StatusBadge } from '@/components/status-badge'
import { EmptyState } from '@/components/feedback-states'
import { Button } from '@/components/ui/button'
import { formatDateTime } from '@/lib/format'
import { describeApplication } from '@/utils/applicationStatus'
import { ApplicationDetailSheet } from './application-detail-sheet'
import { isResumeUpdated } from './helpers'
import { recruitKeys } from './api'
import { RECRUIT_PATHS } from './paths'

export function RecruitApplicationListPage() {
  const params = useParams({ strict: false }) as { id?: string }
  const jobId = Number(params.id)
  const validJob = Number.isFinite(jobId) && jobId > 0
  const queryClient = useQueryClient()
  const { page, pageSize, setPage, setPageSize } = useListState({ defaultPageSize: 20 })
  const clampedPageSize = Math.min(pageSize, 50)
  const [detailItem, setDetailItem] = useState<JobApplication | null>(null)
  const [rejectTarget, setRejectTarget] = useState<JobApplication | null>(null)

  const listQuery = useQuery({
    queryKey: [...recruitKeys.applications(jobId), 'list', page, clampedPageSize],
    queryFn: () => jobApi.listJobApplications(jobId, { page, page_size: clampedPageSize }),
    enabled: validJob,
    placeholderData: (previous) => previous,
  })
  const items = listQuery.data?.items ?? []
  const total = listQuery.data?.total ?? 0
  const unreadCount = listQuery.data?.unread_count ?? 0
  const jobTitle = listQuery.data?.job_title ?? ''

  const rejectMutation = useMutation({
    mutationFn: (id: number) => jobApi.rejectApplication(id),
    onSuccess: () => {
      toast.success('已标记为不合适')
      void queryClient.invalidateQueries({ queryKey: recruitKeys.applications(jobId) })
      void queryClient.invalidateQueries({ queryKey: recruitKeys.applicationDetails })
    },
    onError: (error) => toast.error(apiErrorMessage(error, '操作失败')),
  })

  const columns: DataTableColumn<JobApplication>[] = [
    {
      id: 'candidate',
      header: '候选人',
      cell: (item) => {
        const status = describeApplication(item.status)
        return (
          <div className='min-w-0 space-y-1'>
            <div className='flex flex-wrap items-center gap-2'>
              <span className='font-semibold'>{item.student_real_name_masked || '匿名学员'}</span>
              {!item.employer_viewed_at && <StatusBadge label='未读' tone='warning' />}
              <StatusBadge label={status.label} tone={status.tone} />
            </div>
            <div className='text-xs text-muted-foreground'>投递于 {formatDateTime(item.created_at)}</div>
            {isResumeUpdated(item) && (
              <div className='text-xs text-warning'>该候选人自你收到投递后又更新过简历</div>
            )}
          </div>
        )
      },
    },
    {
      id: 'actions',
      header: '操作',
      headerClassName: 'w-[200px]',
      cell: (item) => {
        const rejecting = rejectMutation.isPending && rejectMutation.variables === item.id
        return (
          <div className='flex flex-wrap items-center gap-2'>
            <Button variant='outline' size='sm' onClick={() => setDetailItem(item)}>
              查看
            </Button>
            {item.status === 'applied' && (
              <Button
                variant='destructive'
                size='sm'
                disabled={rejecting}
                onClick={() => setRejectTarget(item)}
              >
                标记不合适
              </Button>
            )}
          </div>
        )
      },
    },
  ]

  if (!validJob) {
    return (
      <Page>
        <div>
          <AppLink href={RECRUIT_PATHS.jobs} className='text-sm text-muted-foreground hover:underline'>
            ← 返回职位管理
          </AppLink>
        </div>
        <PageHeader title='投递列表' />
        <EmptyState title='未找到该职位' />
      </Page>
    )
  }

  return (
    <Page>
      <div>
        <AppLink href={RECRUIT_PATHS.jobs} className='text-sm text-muted-foreground hover:underline'>
          ← 返回职位管理
        </AppLink>
      </div>
      <PageHeader
        title={`投递列表${jobTitle ? `：${jobTitle}` : ''}`}
        actions={
          unreadCount > 0 ? (
            <span className='text-xs text-muted-foreground'>{unreadCount} 条未读</span>
          ) : undefined
        }
      />
      <DataTable
        rows={items}
        columns={columns}
        getRowKey={(row) => row.id}
        loading={listQuery.isFetching}
        error={listQuery.isError ? listQuery.error : undefined}
        errorTitle='投递加载失败'
        errorDescription='网络或服务端异常，可重试'
        onRetry={() => void listQuery.refetch()}
        retrying={listQuery.isFetching}
        emptyTitle='暂无投递'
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
      <ApplicationDetailSheet
        application={detailItem}
        jobId={jobId}
        onOpenChange={(open) => {
          if (!open) setDetailItem(null)
        }}
      />
      <ConfirmDialog
        open={rejectTarget !== null}
        onOpenChange={(open) => {
          if (!open && !rejectMutation.isPending) setRejectTarget(null)
        }}
        title='标记不合适'
        desc={
          rejectTarget
            ? `确认将「${rejectTarget.student_real_name_masked || '匿名学员'}」的投递标记为不合适吗？`
            : ''
        }
        confirmText='标记不合适'
        destructive
        isLoading={rejectMutation.isPending}
        handleConfirm={() => {
          if (!rejectTarget) return
          rejectMutation.mutate(rejectTarget.id, { onSettled: () => setRejectTarget(null) })
        }}
      />
    </Page>
  )
}
