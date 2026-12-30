import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import { apiErrorMessage } from '@/api/client'
import { jobApi, type JobPosting } from '@/api/job'
import { useListState } from '@/hooks/use-list-state'
import { Page, PageHeader } from '@/components/page'
import { DataTable, type DataTableColumn } from '@/components/data-table'
import { PaginationBar } from '@/components/pagination-bar'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { AppLink } from '@/components/app-link'
import { StatusBadge } from '@/components/status-badge'
import { Button } from '@/components/ui/button'
import { formatDateTime } from '@/lib/format'
import { JobFormDialog } from './job-form-dialog'
import { recruitKeys } from './api'
import { RECRUIT_PATHS } from './paths'

export function RecruitJobManagePage() {
  const queryClient = useQueryClient()
  const { page, pageSize, setPage, setPageSize } = useListState({ defaultPageSize: 20 })
  const clampedPageSize = Math.min(pageSize, 50)
  const [dialogOpen, setDialogOpen] = useState(false)
  const [editingItem, setEditingItem] = useState<JobPosting | null>(null)
  const [pendingOffline, setPendingOffline] = useState<JobPosting | null>(null)

  const listQuery = useQuery({
    queryKey: [...recruitKeys.jobs, 'list', page, clampedPageSize],
    queryFn: () => jobApi.listMyJobs({ page, page_size: clampedPageSize }),
    placeholderData: (previous) => previous,
  })
  const items = listQuery.data?.items ?? []
  const total = listQuery.data?.total ?? 0

  const toggleMutation = useMutation({
    mutationFn: (id: number) => jobApi.toggleJobStatus(id),
    onSuccess: (res) => {
      toast.success(res?.status === 'open' ? '职位已上架' : '职位已下架')
      void queryClient.invalidateQueries({ queryKey: recruitKeys.jobs })
      void queryClient.invalidateQueries({ queryKey: recruitKeys.dashboard })
    },
    onError: (error) => toast.error(apiErrorMessage(error, '操作失败')),
  })

  function openCreate() {
    setEditingItem(null)
    setDialogOpen(true)
  }

  function openEdit(item: JobPosting) {
    setEditingItem(item)
    setDialogOpen(true)
  }

  const columns: DataTableColumn<JobPosting>[] = [
    {
      id: 'job',
      header: '职位',
      cell: (item) => (
        <div className='min-w-0 space-y-1'>
          <div className='flex flex-wrap items-center gap-2'>
            <span className='font-semibold'>{item.title}</span>
            {item.forced_offline ? (
              <StatusBadge label='已强制下架' tone='danger' />
            ) : (
              <StatusBadge
                label={item.status === 'open' ? '招聘中' : '已下架'}
                tone={item.status === 'open' ? 'success' : 'info'}
              />
            )}
          </div>
          <div className='flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted-foreground'>
            {item.position_name && <span>{item.position_name}</span>}
            {item.region && <span>{item.region}</span>}
            {item.salary_text && <span>{item.salary_text}</span>}
            {item.experience_req && <span>经验：{item.experience_req}</span>}
            <span>发布于 {formatDateTime(item.published_at)}</span>
          </div>
          {item.offline_reason && (
            <div className='text-xs text-destructive'>下架原因：{item.offline_reason}</div>
          )}
        </div>
      ),
    },
    {
      id: 'actions',
      header: '操作',
      headerClassName: 'w-[220px]',
      cell: (item) => {
        const toggling = toggleMutation.isPending && toggleMutation.variables === item.id
        return (
          <div className='flex flex-wrap items-center gap-2'>
            <Button asChild variant='link' size='sm' className='h-auto p-0 text-xs'>
              <AppLink href={RECRUIT_PATHS.applications(item.id)}>投递列表</AppLink>
            </Button>
            <Button variant='outline' size='sm' onClick={() => openEdit(item)}>
              编辑
            </Button>
            {!item.forced_offline && (
              item.status === 'open' ? (
                <Button
                  variant='secondary'
                  size='sm'
                  disabled={toggling}
                  onClick={() => setPendingOffline(item)}
                >
                  {toggling && <Loader2 className='animate-spin' />}
                  下架
                </Button>
              ) : (
                <Button
                  size='sm'
                  disabled={toggling}
                  onClick={() => toggleMutation.mutate(item.id)}
                >
                  {toggling && <Loader2 className='animate-spin' />}
                  上架
                </Button>
              )
            )}
          </div>
        )
      },
    },
  ]

  return (
    <Page>
      <PageHeader
        title='职位管理'
        actions={
          <Button size='sm' onClick={openCreate}>
            发布职位
          </Button>
        }
      />
      <DataTable
        rows={items}
        columns={columns}
        getRowKey={(row) => row.id}
        loading={listQuery.isFetching}
        error={listQuery.isError ? listQuery.error : undefined}
        errorTitle='职位加载失败'
        errorDescription='网络或服务端异常，可重试'
        onRetry={() => void listQuery.refetch()}
        retrying={listQuery.isFetching}
        emptyTitle='暂无职位'
        emptyDescription='点击右上角「发布职位」开始招聘'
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
      <JobFormDialog open={dialogOpen} onOpenChange={setDialogOpen} item={editingItem} />
      <ConfirmDialog
        open={pendingOffline !== null}
        onOpenChange={(open) => {
          if (!open && !toggleMutation.isPending) setPendingOffline(null)
        }}
        title='下架职位'
        desc={
          pendingOffline
            ? `确认下架职位「${pendingOffline.title}」吗？下架后学员将无法看到该职位。`
            : ''
        }
        confirmText='下架'
        destructive
        isLoading={toggleMutation.isPending}
        handleConfirm={() => {
          if (!pendingOffline) return
          toggleMutation.mutate(pendingOffline.id, { onSettled: () => setPendingOffline(null) })
        }}
      />
    </Page>
  )
}
