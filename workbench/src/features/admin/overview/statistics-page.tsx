import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { FileDown, Loader2 } from 'lucide-react'
import { apiErrorMessage } from '@/api/client'
import { adminApi, type AdminCourseStat } from '@/api/admin'
import { DataTable, type DataTableColumn } from '@/components/data-table'
import { EmptyState, PageError } from '@/components/feedback-states'
import { Page, PageHeader } from '@/components/page'
import { SectionCard } from '@/components/section-card'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { cn } from '@/lib/utils'
import { toast } from 'sonner'
import { CourseHeatChart, CourseProgressChart } from './statistics-charts'
import { downloadExport, type ExportKind } from './export-api'
import { formatDurationCn } from './format'

const TONE_TEXT: Record<'brand' | 'ok' | 'warn' | 'neutral', string> = {
  brand: 'text-primary',
  ok: 'text-success',
  warn: 'text-warning',
  neutral: 'text-muted-foreground',
}

function StatCardPlain({
  label, value, tone, loading,
}: {
  label: string
  value: string | number
  tone: 'brand' | 'ok' | 'warn' | 'neutral'
  loading: boolean
}) {
  return (
    <Card className='min-w-0 gap-0 py-5 text-center'>
      <CardContent className='space-y-1'>
        {loading ? (
          <Skeleton className='mx-auto h-9 w-24' />
        ) : (
          <p className={cn('text-3xl leading-[1.3] font-bold tabular-nums', TONE_TEXT[tone])}>{value}</p>
        )}
        <p className='text-sm text-muted-foreground'>{label}</p>
      </CardContent>
    </Card>
  )
}

function ProgressCell({ value }: { value: number }) {
  const progress = Number.isFinite(value) ? Math.max(0, Math.min(100, value)) : 0
  const tone = progress >= 100 ? 'bg-success' : progress >= 60 ? 'bg-primary' : progress >= 30 ? 'bg-warning' : 'bg-destructive'
  return (
    <div className='flex min-w-40 items-center gap-2'>
      <div className='h-4 min-w-20 flex-1 overflow-hidden rounded bg-muted'>
        <div className={cn('h-full rounded', tone)} style={{ width: `${progress}%` }} />
      </div>
      <span className='w-12 shrink-0 text-right text-xs tabular-nums text-muted-foreground'>{progress}%</span>
    </div>
  )
}

const COLUMNS: DataTableColumn<AdminCourseStat>[] = [
  {
    id: 'name',
    header: '课程名称',
    cell: (row) => <span className='font-medium'>{row.name || '未命名课程'}</span>,
  },
  {
    id: 'study_count',
    header: '学习人数',
    cell: (row) => row.study_count || 0,
    className: 'text-center tabular-nums',
    headerClassName: 'text-center',
  },
  {
    id: 'total_duration',
    header: '总学习时长',
    cell: (row) => formatDurationCn(row.total_duration || 0),
    className: 'text-center',
    headerClassName: 'text-center',
  },
  {
    id: 'avg_progress',
    header: '平均进度',
    cell: (row) => <ProgressCell value={row.avg_progress || 0} />,
    headerClassName: 'text-center',
  },
]

const EXPORT_BUTTONS: ReadonlyArray<{ kind: ExportKind; label: string; tone: 'primary' | 'warning' | 'info' }> = [
  { kind: 'students', label: '学员名单', tone: 'primary' },
  { kind: 'questions', label: '题库', tone: 'warning' },
  { kind: 'evaluations', label: '评估记录', tone: 'info' },
]

const EXPORT_TONE: Record<'primary' | 'warning' | 'info', string> = {
  primary: '',
  warning: 'border-warning/40 bg-warning/10 text-warning hover:bg-warning/20',
  info: 'border-info/40 bg-info/10 text-info hover:bg-info/20',
}

export function StatisticsPage() {
  const [exporting, setExporting] = useState<ExportKind | null>(null)
  const query = useQuery({
    queryKey: ['admin', 'statistics'],
    queryFn: () => adminApi.getStatistics(),
  })
  const overview = query.data?.overview
  const courseStats = query.data?.course_stats ?? []

  async function handleExport(kind: ExportKind) {
    if (exporting) return
    setExporting(kind)
    try {
      await downloadExport(kind)
      toast.success('导出成功')
    } catch (error) {
      toast.error(apiErrorMessage(error, '导出失败，请稍后重试'))
    } finally {
      setExporting(null)
    }
  }

  const loading = query.isPending

  return (
    <Page>
      <PageHeader title='统计分析' />

      {query.isError ? (
        <PageError
          title='统计数据加载失败'
          description={apiErrorMessage(query.error, '网络或服务端异常，可重试')}
          onRetry={() => void query.refetch()}
          retrying={query.isFetching}
        />
      ) : (
        <>
          <div className='grid grid-cols-2 gap-4 lg:grid-cols-4'>
            <StatCardPlain label='学员总数' value={overview?.total_students || 0} tone='brand' loading={loading} />
            <StatCardPlain label='今日活跃学员' value={overview?.active_today || 0} tone='ok' loading={loading} />
            <StatCardPlain label='课程总数' value={overview?.total_courses || 0} tone='warn' loading={loading} />
            <StatCardPlain label='总学习时长' value={formatDurationCn(overview?.total_study_duration || 0)} tone='neutral' loading={loading} />
          </div>

          <div className='grid grid-cols-1 gap-4 lg:grid-cols-2'>
            <SectionCard title='课程学习热度排行'>
              {loading ? (
                <Skeleton className='h-[300px] w-full' />
              ) : courseStats.length === 0 ? (
                <EmptyState title='暂无课程学习数据' />
              ) : (
                <CourseHeatChart rows={courseStats} />
              )}
            </SectionCard>
            <SectionCard title='课程平均进度对比'>
              {loading ? (
                <Skeleton className='h-[300px] w-full' />
              ) : courseStats.length === 0 ? (
                <EmptyState title='暂无课程学习数据' />
              ) : (
                <CourseProgressChart rows={courseStats} />
              )}
            </SectionCard>
          </div>
        </>
      )}

      <SectionCard title='数据导出'>
        <div className='flex flex-wrap gap-3'>
          {EXPORT_BUTTONS.map((item) => (
            <Button
              key={item.kind}
              variant={item.tone === 'primary' ? 'default' : 'outline'}
              className={EXPORT_TONE[item.tone]}
              disabled={Boolean(exporting)}
              onClick={() => void handleExport(item.kind)}
            >
              {exporting === item.kind ? <Loader2 className='animate-spin' /> : <FileDown />}
              {item.label}
            </Button>
          ))}
        </div>
      </SectionCard>

      {!query.isError && (
        <SectionCard title='课程学习详细数据'>
          <DataTable
            rows={courseStats}
            columns={COLUMNS}
            getRowKey={(row) => row.course_id}
            loading={loading}
            emptyTitle='暂无数据'
          />
        </SectionCard>
      )}
    </Page>
  )
}
