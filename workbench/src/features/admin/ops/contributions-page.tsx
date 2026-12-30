import { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { RefreshCw } from 'lucide-react'
import { toast } from 'sonner'
import { apiErrorMessage } from '@/api/client'
import {
  adminContributionApi,
  type ContributionItem,
  type ContributionReportItem,
} from '@/api/contribution'
import { formatDateTime, formatFileSize } from '@/lib/format'
import { resolveFileUrl } from '@/utils/fileUrl'
import { useListState } from '@/hooks/use-list-state'
import { Page, PageHeader } from '@/components/page'
import { DataTable, type DataTableColumn } from '@/components/data-table'
import { PaginationBar } from '@/components/pagination-bar'
import { StatusBadge } from '@/components/status-badge'
import { Button } from '@/components/ui/button'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { ActionConfirmDialog, useActionConfirm } from './confirm-action'
import { ContributionDetailSheet } from './contribution-detail-sheet'
import { REPORT_REASON_LABEL } from './ops-utils'
import { ReasonDialog } from './reason-dialog'

export function ContributionManagePage() {
  const list = useListState({ defaultPageSize: 20 })
  const queryClient = useQueryClient()
  const confirm = useActionConfirm()
  const tab = list.get('tab') === 'reports' ? 'reports' : 'pending'
  const reportStatus = list.get('report_status', 'all') === '1' ? '1' : list.get('report_status', 'all') === '0' ? '0' : 'all'
  const [detailItem, setDetailItem] = useState<ContributionItem | null>(null)
  const [rejectTarget, setRejectTarget] = useState<ContributionItem | null>(null)
  const [handlingId, setHandlingId] = useState<number | null>(null)

  const pendingQuery = useQuery({
    queryKey: ['admin-contributions-pending', list.page, list.pageSize],
    queryFn: () => adminContributionApi.listPending({ page: list.page, page_size: list.pageSize }),
    placeholderData: (previous) => previous,
    enabled: tab === 'pending',
  })

  const reportsQuery = useQuery({
    queryKey: ['admin-contributions-reports', reportStatus, list.page, list.pageSize],
    queryFn: () =>
      adminContributionApi.listReports({
        status: reportStatus === 'all' ? undefined : Number(reportStatus),
        page: list.page,
        page_size: list.pageSize,
      }),
    placeholderData: (previous) => previous,
    enabled: tab === 'reports',
  })

  const activeFetching = tab === 'pending' ? pendingQuery.isFetching : reportsQuery.isFetching

  function refresh() {
    if (tab === 'pending') void pendingQuery.refetch()
    else void reportsQuery.refetch()
  }

  function handleTabChange(value: string) {
    list.setParams({ tab: value === 'reports' ? 'reports' : null, page: null })
  }

  function handleReportStatusChange(value: string) {
    list.setParams({ report_status: value === 'all' ? null : value })
  }

  function approve(row: ContributionItem) {
    confirm.setPending({
      title: '审核通过',
      description: `通过「${row.title}」？作者将 +50 分。`,
      confirmText: '通过并发分',
      action: async () => {
        await adminContributionApi.approve(row.id)
        toast.success('已通过，+50 分已入账')
        if (detailItem?.id === row.id) setDetailItem(null)
        await queryClient.invalidateQueries({ queryKey: ['admin-contributions-pending'] })
      },
    })
  }

  async function handleReject(reason: string) {
    if (!rejectTarget) return
    const row = rejectTarget
    await adminContributionApi.reject(row.id, reason)
    toast.success('已驳回')
    setRejectTarget(null)
    if (detailItem?.id === row.id) setDetailItem(null)
    await queryClient.invalidateQueries({ queryKey: ['admin-contributions-pending'] })
  }

  function archiveReport(row: ContributionReportItem) {
    confirm.setPending({
      title: '处置举报：下架',
      description: `下架被举报投稿 #${row.contribution_id}（${row.contribution_title || ''}）并回收已发积分？`,
      confirmText: '下架并回收',
      destructive: true,
      action: async () => {
        await adminContributionApi.handleReport(row.id, 'archive')
        toast.success('已下架并回收')
        await queryClient.invalidateQueries({ queryKey: ['admin-contributions-reports'] })
      },
    })
  }

  async function dismissReport(row: ContributionReportItem) {
    setHandlingId(row.id)
    try {
      await adminContributionApi.handleReport(row.id, 'dismiss')
      toast.success('已驳回举报')
      await queryClient.invalidateQueries({ queryKey: ['admin-contributions-reports'] })
    } catch (error) {
      toast.error(apiErrorMessage(error, '操作失败'))
    } finally {
      setHandlingId(null)
    }
  }

  const pendingColumns: DataTableColumn<ContributionItem>[] = [
    { id: 'id', header: 'ID', cell: (row) => row.id, className: 'w-16 text-center' },
    {
      id: 'title',
      header: '投稿',
      cell: (row) => (
        <div className='space-y-1'>
          <button
            type='button'
            className='text-left font-medium underline-offset-2 hover:underline'
            onClick={() => setDetailItem(row)}
          >
            {row.title}
          </button>
          <p className='line-clamp-2 text-xs text-muted-foreground'>{row.intro}</p>
        </div>
      ),
    },
    {
      id: 'author',
      header: '作者',
      className: 'w-28',
      cell: (row) => (row.author?.anonymous ? '匿名' : row.author?.username || '—'),
    },
    {
      id: 'files',
      header: '文件',
      className: 'w-56',
      cell: (row) => (
        <div className='space-y-1'>
          {(row.files ?? []).length === 0 ? (
            <span className='text-muted-foreground'>—</span>
          ) : (
            (row.files ?? []).map((file, index) => (
              <a
                key={`${file.file_url}-${index}`}
                className='block text-xs text-primary underline-offset-2 hover:underline'
                href={resolveFileUrl(file.file_url)}
                target='_blank'
                rel='noreferrer'
              >
                {file.file_name}（{formatFileSize(file.file_size)}）
              </a>
            ))
          )}
        </div>
      ),
    },
    { id: 'created_at', header: '提交时间', cell: (row) => formatDateTime(row.created_at), className: 'w-44' },
    {
      id: 'actions',
      header: '操作',
      className: 'w-32 whitespace-nowrap',
      cell: (row) => (
        <div className='flex items-center gap-1'>
          <Button variant='link' size='sm' className='h-auto px-2 text-success hover:text-success/80' onClick={() => approve(row)}>通过</Button>
          <Button variant='link' size='sm' className='h-auto px-2 text-destructive hover:text-destructive/80' onClick={() => setRejectTarget(row)}>驳回</Button>
        </div>
      ),
    },
  ]

  const reportColumns: DataTableColumn<ContributionReportItem>[] = [
    { id: 'id', header: 'ID', cell: (row) => row.id, className: 'w-16 text-center' },
    {
      id: 'contribution',
      header: '被举报投稿',
      cell: (row) => `#${row.contribution_id} ${row.contribution_title || ''}`,
    },
    {
      id: 'reason',
      header: '举报理由',
      className: 'w-28',
      cell: (row) => REPORT_REASON_LABEL[row.reason] || row.reason,
    },
    {
      id: 'status',
      header: '状态',
      className: 'w-24',
      cell: (row) => <StatusBadge label={row.status === 1 ? '已处理' : '待处理'} tone={row.status === 1 ? 'success' : 'danger'} />,
    },
    { id: 'created_at', header: '时间', cell: (row) => formatDateTime(row.created_at), className: 'w-44' },
    {
      id: 'actions',
      header: '操作',
      className: 'w-44 whitespace-nowrap',
      cell: (row) =>
        row.status === 0 ? (
          <div className='flex items-center gap-1'>
            <Button
              variant='link'
              size='sm'
              className='h-auto px-2 text-destructive hover:text-destructive/80'
              disabled={handlingId === row.id}
              onClick={() => archiveReport(row)}
            >
              下架并回收
            </Button>
            <Button
              variant='link'
              size='sm'
              className='h-auto px-2'
              disabled={handlingId === row.id}
              onClick={() => void dismissReport(row)}
            >
              驳回举报
            </Button>
          </div>
        ) : (
          <span className='text-muted-foreground'>—</span>
        ),
    },
  ]

  return (
    <Page>
      <PageHeader
        title='资料投稿管理'
        actions={
          <Button variant='outline' size='sm' onClick={refresh} disabled={activeFetching}>
            <RefreshCw className={activeFetching ? 'animate-spin' : ''} />刷新
          </Button>
        }
      />

      <Tabs value={tab} onValueChange={handleTabChange}>
        <TabsList>
          <TabsTrigger value='pending'>待审核</TabsTrigger>
          <TabsTrigger value='reports'>举报处置</TabsTrigger>
        </TabsList>
      </Tabs>

      {tab === 'pending' ? (
        <div className='space-y-4'>
          <DataTable<ContributionItem>
            rows={pendingQuery.data?.items ?? []}
            columns={pendingColumns}
            getRowKey={(row) => row.id}
            loading={pendingQuery.isPending}
            error={pendingQuery.isError ? pendingQuery.error : undefined}
            errorTitle='审核队列加载失败'
            errorDescription={pendingQuery.error ? apiErrorMessage(pendingQuery.error, '网络或服务端异常，可重试') : undefined}
            onRetry={() => void pendingQuery.refetch()}
            retrying={pendingQuery.isFetching && !pendingQuery.isPending}
            emptyTitle='暂无待审核投稿'
          />
          <PaginationBar
            page={list.page}
            pageSize={list.pageSize}
            total={pendingQuery.data?.total ?? 0}
            onPageChange={list.setPage}
            onPageSizeChange={list.setPageSize}
          />
        </div>
      ) : (
        <div className='space-y-4'>
          <Tabs value={reportStatus} onValueChange={handleReportStatusChange}>
            <TabsList>
              <TabsTrigger value='all'>全部</TabsTrigger>
              <TabsTrigger value='0'>待处理</TabsTrigger>
              <TabsTrigger value='1'>已处理</TabsTrigger>
            </TabsList>
          </Tabs>
          <DataTable<ContributionReportItem>
            rows={reportsQuery.data?.items ?? []}
            columns={reportColumns}
            getRowKey={(row) => row.id}
            loading={reportsQuery.isPending}
            error={reportsQuery.isError ? reportsQuery.error : undefined}
            errorTitle='举报队列加载失败'
            errorDescription={reportsQuery.error ? apiErrorMessage(reportsQuery.error, '网络或服务端异常，可重试') : undefined}
            onRetry={() => void reportsQuery.refetch()}
            retrying={reportsQuery.isFetching && !reportsQuery.isPending}
            emptyTitle='暂无举报'
          />
          <PaginationBar
            page={list.page}
            pageSize={list.pageSize}
            total={reportsQuery.data?.total ?? 0}
            onPageChange={list.setPage}
            onPageSizeChange={list.setPageSize}
          />
        </div>
      )}

      <ContributionDetailSheet
        item={detailItem}
        open={detailItem !== null}
        onOpenChange={(open) => { if (!open) setDetailItem(null) }}
        onApprove={approve}
        onReject={setRejectTarget}
      />

      <ReasonDialog
        open={rejectTarget !== null}
        onOpenChange={(open) => { if (!open) setRejectTarget(null) }}
        title='驳回投稿'
        description={rejectTarget ? `驳回「${rejectTarget.title}」，请填写原因（将送达作者）：` : ''}
        placeholder='请填写驳回原因'
        confirmText='驳回'
        requiredMessage='驳回原因必填'
        onConfirm={handleReject}
      />

      <ActionConfirmDialog
        pending={confirm.pending}
        loading={confirm.loading}
        onConfirm={() => void confirm.handleConfirm()}
        onCancel={confirm.cancel}
      />
    </Page>
  )
}
