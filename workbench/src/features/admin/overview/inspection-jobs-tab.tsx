import { useEffect, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { RefreshCw } from 'lucide-react'
import { apiErrorMessage } from '@/api/client'
import type { JobPostingDTO, ReportDTO } from '@/api/generated/job'
import { inspectionApi } from '@/api/inspection'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { DataTable, type DataTableColumn } from '@/components/data-table'
import { PaginationBar } from '@/components/pagination-bar'
import { SectionCard } from '@/components/section-card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { useListState } from '@/hooks/use-list-state'
import { formatDateTime } from '@/lib/format'
import { toast } from 'sonner'

function pageParam(raw: string): number {
  const value = Number(raw)
  return Number.isFinite(value) && value > 0 ? Math.floor(value) : 1
}

const JOB_COLUMNS: DataTableColumn<JobPostingDTO>[] = [
  {
    id: 'title',
    header: '职位',
    cell: (row) => (
      <div className='min-w-0 space-y-1'>
        <div className='flex flex-wrap items-center gap-2'>
          <span className='font-semibold text-foreground'>{row.title}</span>
          {row.forced_offline ? (
            <span className='text-destructive'>已强制下架：{row.offline_reason}</span>
          ) : row.status === 'closed' ? (
            <span className='text-muted-foreground'>已下架</span>
          ) : null}
        </div>
        <div className='text-xs text-muted-foreground'>企业 {row.recruiter_id} · {row.region}</div>
      </div>
    ),
  },
]

const REPORT_COLUMNS: DataTableColumn<ReportDTO>[] = [
  {
    id: 'job',
    header: '举报内容',
    cell: (row) => (
      <div className='min-w-0 space-y-1'>
        <div className='flex flex-wrap items-center gap-2'>
          <span className='font-semibold text-foreground'>{row.job_title}</span>
          <span className='text-xs text-muted-foreground'>职位 #{row.job_posting_id} · 举报人 {row.student_user_id}</span>
        </div>
        <div className='text-xs text-muted-foreground'>{row.reason}</div>
        <div className='text-xs text-muted-foreground'>{formatDateTime(row.created_at)}</div>
      </div>
    ),
  },
]

export function InspectionJobsTab() {
  const list = useListState({ defaultPageSize: 20 })
  const jobsPage = pageParam(list.get('jobs_page', '1'))
  const reportsPage = pageParam(list.get('reports_page', '1'))
  const recruiterId = list.get('recruiter_id')
  const [recruiterDraft, setRecruiterDraft] = useState(recruiterId)
  const [offlineJob, setOfflineJob] = useState<JobPostingDTO | null>(null)
  const [offlineReason, setOfflineReason] = useState('')
  const queryClient = useQueryClient()

  useEffect(() => {
    setRecruiterDraft(recruiterId)
  }, [recruiterId])

  const jobsQuery = useQuery({
    queryKey: ['admin', 'inspection', 'jobs', jobsPage, recruiterId],
    queryFn: () => inspectionApi.jobs({
      page: jobsPage,
      page_size: 20,
      ...(recruiterId ? { recruiter_id: recruiterId } : {}),
    }),
    placeholderData: (previous) => previous,
  })
  const reportsQuery = useQuery({
    queryKey: ['admin', 'inspection', 'job-reports', reportsPage],
    queryFn: () => inspectionApi.jobReports({ page: reportsPage, page_size: 20 }),
    placeholderData: (previous) => previous,
  })

  const forceOffline = useMutation({
    mutationFn: (payload: { id: number; reason: string }) => inspectionApi.forceOfflineJob(payload.id, payload.reason),
    onSuccess: () => {
      toast.success('职位已强制下架')
      setOfflineJob(null)
      setOfflineReason('')
      void queryClient.invalidateQueries({ queryKey: ['admin', 'inspection', 'jobs'] })
      void queryClient.invalidateQueries({ queryKey: ['admin', 'inspection', 'job-reports'] })
    },
    onError: (error) => toast.error(apiErrorMessage(error, '操作失败')),
  })

  const handleReport = useMutation({
    mutationFn: (id: number) => inspectionApi.handleJobReport(id),
    onSuccess: () => {
      toast.success('举报已标记为已处理')
      void queryClient.invalidateQueries({ queryKey: ['admin', 'inspection', 'job-reports'] })
    },
    onError: (error) => toast.error(apiErrorMessage(error, '操作失败')),
  })

  function applyRecruiter() {
    const next = recruiterDraft.trim()
    if (next === recruiterId) {
      void jobsQuery.refetch()
      return
    }
    list.setParams({ recruiter_id: next || null, jobs_page: null }, false)
  }

  function openOffline(job: JobPostingDTO) {
    setOfflineJob(job)
    setOfflineReason('')
  }

  function closeOffline() {
    if (forceOffline.isPending) return
    setOfflineJob(null)
    setOfflineReason('')
  }

  function confirmOffline() {
    if (!offlineJob) return
    const reason = offlineReason.trim()
    if (!reason) {
      toast.warning('下架原因不能为空')
      return
    }
    forceOffline.mutate({ id: offlineJob.id, reason })
  }

  const jobColumns: DataTableColumn<JobPostingDTO>[] = [
    ...JOB_COLUMNS,
    {
      id: 'actions',
      header: '操作',
      headerClassName: 'w-28 text-center',
      className: 'text-center',
      cell: (row) => (row.forced_offline ? null : (
        <Button size='sm' variant='outline' onClick={() => openOffline(row)}>强制下架</Button>
      )),
    },
  ]

  const reportColumns: DataTableColumn<ReportDTO>[] = [
    ...REPORT_COLUMNS,
    {
      id: 'actions',
      header: '操作',
      headerClassName: 'w-32 text-center',
      className: 'text-center',
      cell: (row) => (
        <Button
          size='sm'
          variant='outline'
          disabled={handleReport.isPending}
          onClick={() => handleReport.mutate(row.id)}
        >
          标记已处理
        </Button>
      ),
    },
  ]

  return (
    <div className='flex flex-col gap-4'>
      <SectionCard
        title='招聘职位巡检'
        actions={(
          <Button size='sm' variant='outline' onClick={applyRecruiter} disabled={jobsQuery.isFetching}>
            <RefreshCw className={jobsQuery.isFetching ? 'animate-spin' : undefined} />刷新
          </Button>
        )}
      >
        <DataTable
          toolbar={(
            <Input
              value={recruiterDraft}
              onChange={(event) => setRecruiterDraft(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter') applyRecruiter()
              }}
              onBlur={() => {
                if (recruiterDraft.trim() !== recruiterId) applyRecruiter()
              }}
              placeholder='按企业 ID 筛'
              className='w-36'
              aria-label='按企业 ID 筛'
            />
          )}
          rows={jobsQuery.data?.items ?? []}
          columns={jobColumns}
          getRowKey={(row) => row.id}
          loading={jobsQuery.isPending}
          error={jobsQuery.error}
          errorTitle='职位加载失败'
          errorDescription='网络或服务端异常，可重试'
          onRetry={() => void jobsQuery.refetch()}
          retrying={jobsQuery.isFetching}
          emptyTitle='暂无数据'
          footer={(
            <PaginationBar
              page={jobsPage}
              pageSize={20}
              total={jobsQuery.data?.total ?? 0}
              onPageChange={(next) => list.setParams({ jobs_page: next <= 1 ? null : next }, false)}
            />
          )}
        />
      </SectionCard>

      <SectionCard
        title='职位举报队列'
        actions={(
          <Button size='sm' variant='outline' onClick={() => void reportsQuery.refetch()} disabled={reportsQuery.isFetching}>
            <RefreshCw className={reportsQuery.isFetching ? 'animate-spin' : undefined} />刷新
          </Button>
        )}
      >
        <DataTable
          rows={reportsQuery.data?.items ?? []}
          columns={reportColumns}
          getRowKey={(row) => row.id}
          loading={reportsQuery.isPending}
          error={reportsQuery.error}
          errorTitle='举报队列加载失败'
          errorDescription='网络或服务端异常，可重试'
          onRetry={() => void reportsQuery.refetch()}
          retrying={reportsQuery.isFetching}
          emptyTitle='暂无待处理举报'
          footer={(
            <PaginationBar
              page={reportsPage}
              pageSize={20}
              total={reportsQuery.data?.total ?? 0}
              onPageChange={(next) => list.setParams({ reports_page: next <= 1 ? null : next }, false)}
            />
          )}
        />
      </SectionCard>

      <ConfirmDialog
        open={Boolean(offlineJob)}
        onOpenChange={(open) => {
          if (!open) closeOffline()
        }}
        title='强制下架职位'
        desc={<span>职位「{offlineJob?.title}」将被强制下架，学员侧立即不可见，企业不能自行重新上架。</span>}
        confirmText='确认下架'
        cancelBtnText='取消'
        destructive
        isLoading={forceOffline.isPending}
        handleConfirm={confirmOffline}
      >
        <div className='space-y-1'>
          <Textarea
            value={offlineReason}
            onChange={(event) => setOfflineReason(event.target.value)}
            rows={3}
            maxLength={500}
            placeholder='请填写下架原因（将邮件通知企业）'
            disabled={forceOffline.isPending}
          />
          <div className='text-right text-xs text-muted-foreground'>{offlineReason.length}/500</div>
        </div>
      </ConfirmDialog>
    </div>
  )
}
