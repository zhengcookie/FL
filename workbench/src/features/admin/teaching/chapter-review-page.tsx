import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { MoreHorizontal, RefreshCw } from 'lucide-react'
import { toast } from 'sonner'
import { adminApi } from '@/api/admin'
import type { ChapterReviewQueueItemDTO } from '@/api/generated/admin'
import { apiErrorMessage } from '@/api/client'
import { formatDateTime } from '@/lib/format'
import { useListState } from '@/hooks/use-list-state'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { DataTable, type DataTableColumn } from '@/components/data-table'
import { Page, PageHeader } from '@/components/page'
import { PaginationBar } from '@/components/pagination-bar'
import { StatusBadge } from '@/components/status-badge'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { ChapterSnapshotDialog } from './chapter-snapshot-dialog'
import { RejectReasonDialog } from './reject-dialog'

type ApproveTarget = {
  mode: 'single' | 'batch'
  ids: number[]
  title: string
  desc: string
}

type RejectTarget = { mode: 'single'; id: number } | { mode: 'batch' }

function reportBatchResult(
  action: string,
  okCount: number,
  failures: { chapter_id: number; reason: string }[]
) {
  if (failures.length === 0) {
    toast.success(`已${action} ${okCount} 个章节`)
    return
  }
  const detail = failures.map((failure) => `#${failure.chapter_id}：${failure.reason}`).join('；')
  toast.warning(`${action}成功 ${okCount} 个，失败 ${failures.length} 个 —— ${detail}`)
}

export function ChapterReviewPage() {
  const queryClient = useQueryClient()
  const { page, pageSize, setPage, setPageSize } = useListState({ defaultPageSize: 10 })
  const [selectedIds, setSelectedIds] = useState<number[]>([])
  const [previewChapterId, setPreviewChapterId] = useState<number | null>(null)
  const [approveTarget, setApproveTarget] = useState<ApproveTarget | null>(null)
  const [rejectTarget, setRejectTarget] = useState<RejectTarget | null>(null)

  const listQuery = useQuery({
    queryKey: ['admin', 'chapter-reviews', page, pageSize],
    queryFn: () => adminApi.listPendingChapterReviews({ page, page_size: pageSize }),
    placeholderData: (previous) => previous,
  })
  const rows = listQuery.data?.items ?? []
  const total = listQuery.data?.total ?? 0

  const snapshotQuery = useQuery({
    queryKey: ['admin', 'chapter-review-snapshot', previewChapterId],
    queryFn: () => adminApi.getChapterReviewSnapshot(previewChapterId as number),
    enabled: previewChapterId != null,
  })
  const snapshot = snapshotQuery.data ?? null

  const [syncedUpdatedAt, setSyncedUpdatedAt] = useState(listQuery.dataUpdatedAt)
  if (syncedUpdatedAt !== listQuery.dataUpdatedAt) {
    setSyncedUpdatedAt(listQuery.dataUpdatedAt)
    setSelectedIds([])
  }

  function invalidateQueue() {
    void queryClient.invalidateQueries({ queryKey: ['admin', 'chapter-reviews'] })
    void queryClient.invalidateQueries({ queryKey: ['admin', 'chapter-review-snapshot'] })
  }

  const approveMutation = useMutation({
    mutationFn: async (variables: { mode: 'single' | 'batch'; ids: number[] }) => {
      if (variables.mode === 'batch') {
        const result = await adminApi.batchApproveChapterReviews(variables.ids)
        return { batch: true as const, approved: result.approved_count, failures: result.failures }
      }
      await adminApi.approveChapterReview(variables.ids[0])
      return { batch: false as const }
    },
    onSuccess: (result) => {
      if (result.batch) {
        reportBatchResult('过审', result.approved, result.failures)
        setSelectedIds([])
      } else {
        toast.success('已通过')
      }
      setApproveTarget(null)
      invalidateQueue()
    },
    onError: (error) => {
      toast.error(apiErrorMessage(error, '通过审核失败'))
      setApproveTarget(null)
    },
  })

  const rejectMutation = useMutation({
    mutationFn: (variables: { ids: number[]; reason: string }) =>
      adminApi.batchRejectChapterReviews(variables.ids, variables.reason),
    onSuccess: (result) => {
      reportBatchResult('驳回', result.rejected_count, result.failures)
      setSelectedIds([])
      setPreviewChapterId(null)
      invalidateQueue()
    },
    onError: (error) => toast.error(apiErrorMessage(error, '驳回失败')),
  })

  function toggleSelect(id: number, checked: boolean) {
    setSelectedIds((prev) => (checked ? (prev.includes(id) ? prev : [...prev, id]) : prev.filter((item) => item !== id)))
  }

  function toggleSelectAll(checked: boolean) {
    setSelectedIds(checked ? rows.map((row) => row.chapter_id) : [])
  }

  function approveOne(row: Pick<ChapterReviewQueueItemDTO, 'chapter_id' | 'chapter_title'>) {
    setApproveTarget({
      mode: 'single',
      ids: [row.chapter_id],
      title: '通过审核',
      desc: `确认通过章节「${row.chapter_title}」？通过后学员端立即更新。`,
    })
  }

  function batchApprove() {
    if (selectedIds.length === 0) return
    setApproveTarget({
      mode: 'batch',
      ids: [...selectedIds],
      title: '批量过审',
      desc: `确认批量通过 ${selectedIds.length} 个章节？通过后学员端立即更新。`,
    })
  }

  function rejectOne(row: Pick<ChapterReviewQueueItemDTO, 'chapter_id'>) {
    setRejectTarget({ mode: 'single', id: row.chapter_id })
  }

  function openBatchReject() {
    if (selectedIds.length === 0) return
    setRejectTarget({ mode: 'batch' })
  }

  function approveFromSnapshot() {
    if (!snapshot) return
    setPreviewChapterId(null)
    approveOne({ chapter_id: snapshot.chapter_id, chapter_title: snapshot.chapter_title })
  }

  function rejectFromSnapshot() {
    if (!snapshot) return
    rejectOne({ chapter_id: snapshot.chapter_id })
  }

  const allSelected = rows.length > 0 && rows.every((row) => selectedIds.includes(row.chapter_id))
  const someSelected = rows.some((row) => selectedIds.includes(row.chapter_id))

  const columns: DataTableColumn<ChapterReviewQueueItemDTO>[] = [
    {
      id: 'select',
      header: (
        <Checkbox
          checked={allSelected ? true : someSelected ? 'indeterminate' : false}
          onCheckedChange={(checked) => toggleSelectAll(checked === true)}
          aria-label='全选当前页'
        />
      ),
      className: 'w-10',
      cell: (row) => (
        <Checkbox
          checked={selectedIds.includes(row.chapter_id)}
          onCheckedChange={(checked) => toggleSelect(row.chapter_id, checked === true)}
          aria-label={`选择章节 ${row.chapter_id}`}
        />
      ),
    },
    { id: 'id', header: 'ID', cell: (row) => row.chapter_id, className: 'w-16' },
    {
      id: 'chapter',
      header: '章节',
      cell: (row) => (
        <div className='flex flex-col leading-tight'>
          <span className='text-sm font-medium'>{row.chapter_title}</span>
          <span className='text-xs text-muted-foreground'>{row.course_name}</span>
        </div>
      ),
    },
    {
      id: 'files',
      header: '文件',
      className: 'w-24',
      cell: (row) =>
        row.file_count > 0 ? (
          <StatusBadge label={`${row.file_count} 个`} tone='info' />
        ) : (
          <span className='text-sm text-muted-foreground'>—</span>
        ),
    },
    {
      id: 'frozen',
      header: '提交时间',
      cell: (row) => formatDateTime(row.frozen_at),
    },
    {
      id: 'actions',
      header: '操作',
      className: 'w-16 text-center',
      cell: (row) => (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant='ghost' size='icon' className='size-8' aria-label='章节审核操作'>
              <MoreHorizontal />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align='end'>
            <DropdownMenuItem onSelect={() => setPreviewChapterId(row.chapter_id)}>预览快照</DropdownMenuItem>
            <DropdownMenuItem onSelect={() => approveOne(row)}>通过</DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem variant='destructive' onSelect={() => rejectOne(row)}>驳回</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      ),
    },
  ]

  const toolbar = (
    <div className='flex flex-wrap items-center gap-2'>
      <Button type='button' size='sm' disabled={selectedIds.length === 0} onClick={batchApprove}>
        批量过审（{selectedIds.length}）
      </Button>
      <Button
        type='button'
        size='sm'
        variant='destructive'
        disabled={selectedIds.length === 0}
        onClick={openBatchReject}
      >
        批量驳回（{selectedIds.length}）
      </Button>
    </div>
  )

  const pagination = total > 0 ? (
    <PaginationBar
      page={page}
      pageSize={pageSize}
      total={total}
      onPageChange={setPage}
      onPageSizeChange={setPageSize}
    />
  ) : undefined

  return (
    <Page>
      <PageHeader
        title='章节审核'
        description='审核的是提交时快照，讲师后续改动不影响在审内容。'
        actions={
          <Button
            type='button'
            variant='outline'
            size='icon'
            aria-label='刷新'
            disabled={listQuery.isFetching}
            onClick={() => void listQuery.refetch()}
          >
            <RefreshCw className={listQuery.isFetching ? 'animate-spin' : undefined} />
          </Button>
        }
      />

      <DataTable
        rows={rows}
        columns={columns}
        getRowKey={(row) => row.chapter_id}
        loading={listQuery.isPending}
        error={listQuery.error}
        retrying={listQuery.isFetching}
        onRetry={() => void listQuery.refetch()}
        errorTitle='待审队列加载失败'
        errorDescription='网络或服务端异常，可重试'
        emptyTitle='暂无待审章节'
        emptyDescription='讲师提交审核后，章节会出现在这里'
        toolbar={toolbar}
        footer={pagination}
      />

      <ChapterSnapshotDialog
        open={previewChapterId != null}
        onOpenChange={(next) => { if (!next) setPreviewChapterId(null) }}
        snapshot={snapshot}
        loading={previewChapterId != null && snapshotQuery.isPending}
        error={snapshotQuery.error}
        retrying={snapshotQuery.isFetching}
        onRetry={() => void snapshotQuery.refetch()}
        onApprove={approveFromSnapshot}
        onReject={rejectFromSnapshot}
      />

      <ConfirmDialog
        open={approveTarget !== null}
        onOpenChange={(next) => { if (!next && !approveMutation.isPending) setApproveTarget(null) }}
        title={approveTarget?.title ?? '通过审核'}
        desc={approveTarget?.desc ?? ''}
        confirmText='通过'
        isLoading={approveMutation.isPending}
        handleConfirm={() => {
          if (approveTarget) {
            approveMutation.mutate({ mode: approveTarget.mode, ids: approveTarget.ids })
          }
        }}
      />

      <RejectReasonDialog
        open={rejectTarget !== null}
        onOpenChange={(next) => { if (!next) setRejectTarget(null) }}
        title={rejectTarget?.mode === 'batch' ? '批量驳回（统一理由）' : '驳回章节'}
        description='请填写驳回理由，讲师将看到此说明'
        onConfirm={async (reason) => {
          if (!rejectTarget) return
          const ids = rejectTarget.mode === 'batch' ? [...selectedIds] : [rejectTarget.id]
          await rejectMutation.mutateAsync({ ids, reason: reason.trim() })
        }}
      />
    </Page>
  )
}
