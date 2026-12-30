import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { CircleCheck, CircleX, Loader2, RefreshCw, WandSparkles } from 'lucide-react'
import { toast } from 'sonner'
import { apiErrorMessage } from '@/api/client'
import { adminApi } from '@/api/admin'
import { cn } from '@/lib/utils'
import { Page, PageHeader } from '@/components/page'
import { SectionCard } from '@/components/section-card'
import { EmptyState, PageError } from '@/components/feedback-states'
import { MarkdownContent } from '@/components/markdown-content'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { useGenerateTask, type GenerateTaskPhase } from './use-generate-task'

function renderPhaseStatus(phase: GenerateTaskPhase): ReactNode {
  switch (phase) {
    case 'pending':
      return <><Loader2 className='size-4 animate-spin' />任务排队中...</>
    case 'processing':
      return <><Loader2 className='size-4 animate-spin' />正在调用 AI 生成内容，预计每个章节约 20-40 秒...</>
    case 'completed':
      return '生成完成'
    case 'failed':
      return '生成失败'
    case 'timeout':
      return '轮询超时'
    case 'error':
      return '状态查询失败'
    default:
      return null
  }
}

export function ContentGeneratePage() {
  const queryClient = useQueryClient()
  const controller = useGenerateTask()
  const { task, phase, errorMessage, taskId, isRunning, start, retry, reset } = controller
  const [selectedCourseId, setSelectedCourseId] = useState<number | null>(null)
  const [selectedChapterIds, setSelectedChapterIds] = useState<number[]>([])
  const [generating, setGenerating] = useState(false)
  const [preview, setPreview] = useState<{ title: string; content: string } | null>(null)
  const lastNotifiedRef = useRef<string | null>(null)

  const coursesQuery = useQuery({
    queryKey: ['admin-content-courses'],
    queryFn: () => adminApi.getCourses({ page: 1, page_size: 100 }),
  })
  const chaptersQuery = useQuery({
    queryKey: ['admin-content-chapters', selectedCourseId],
    queryFn: () => adminApi.getCourseDetail(selectedCourseId as number),
    enabled: selectedCourseId !== null,
  })

  const courses = coursesQuery.data?.items ?? []
  const chapters = chaptersQuery.data?.chapters ?? []
  const results = task?.results ?? []

  const progressPercent = useMemo(() => {
    if (!task) return 0
    if (phase === 'completed') return 100
    if (!task.total) return 0
    return Math.min(100, Math.round(((task.completed ?? 0) / task.total) * 100))
  }, [phase, task])

  useEffect(() => {
    if ((phase !== 'completed' && phase !== 'failed') || !taskId || !task) return
    if (lastNotifiedRef.current === taskId) return
    lastNotifiedRef.current = taskId
    if (phase === 'completed') {
      const successCount = (task.results ?? []).filter((item) => item.status === 'success').length
      const total = task.total || task.results?.length || 0
      toast.success(`生成完成：${successCount}/${total} 个章节成功`)
    } else {
      toast.error('生成失败')
    }
    if (selectedCourseId !== null) {
      void queryClient.invalidateQueries({ queryKey: ['admin-content-chapters', selectedCourseId] })
    }
  }, [phase, task, taskId, queryClient, selectedCourseId])

  function handleCourseChange(value: string) {
    const next = Number(value)
    setSelectedCourseId(Number.isFinite(next) && next > 0 ? next : null)
    setSelectedChapterIds([])
  }

  function toggleChapter(chapterId: number, checked: boolean) {
    setSelectedChapterIds((current) =>
      checked ? (current.includes(chapterId) ? current : [...current, chapterId]) : current.filter((id) => id !== chapterId)
    )
  }

  function selectAll() {
    setSelectedChapterIds(chapters.map((chapter) => chapter.chapter_id))
  }

  function selectNone() {
    setSelectedChapterIds([])
  }

  async function handleGenerate() {
    if (!selectedCourseId || selectedChapterIds.length === 0) {
      toast.warning('请选择课程和章节')
      return
    }
    setGenerating(true)
    reset()
    lastNotifiedRef.current = null
    try {
      const created = await adminApi.generateContent({
        course_id: selectedCourseId,
        chapter_ids: selectedChapterIds,
      })
      if (!created?.task_id) {
        toast.error('未返回生成任务，请稍后重试')
        return
      }
      start(created.task_id)
    } catch (error) {
      toast.error(apiErrorMessage(error, '内容生成失败'))
    } finally {
      setGenerating(false)
    }
  }

  return (
    <Page className='mx-auto w-full max-w-3xl'>
      <PageHeader title='课程内容预生成' />

      <SectionCard>
        <div className='space-y-5'>
          <div className='space-y-2'>
            <Label htmlFor='content-course'>选择课程</Label>
            {coursesQuery.isError ? (
              <div className='flex flex-wrap items-center gap-2 rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive'>
                <span>课程加载失败：{apiErrorMessage(coursesQuery.error, '请稍后重试')}</span>
                <Button variant='outline' size='sm' onClick={() => void coursesQuery.refetch()} disabled={coursesQuery.isFetching}>
                  {coursesQuery.isFetching ? <Loader2 className='animate-spin' /> : <RefreshCw />}重试
                </Button>
              </div>
            ) : (
              <Select
                value={selectedCourseId !== null ? String(selectedCourseId) : undefined}
                onValueChange={handleCourseChange}
                disabled={coursesQuery.isPending}
              >
                <SelectTrigger id='content-course' className='w-full'>
                  <SelectValue placeholder={coursesQuery.isPending ? '加载中…' : '请选择课程'} />
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    {courses.map((course) => (
                      <SelectItem key={course.course_id} value={String(course.course_id)}>{course.name}</SelectItem>
                    ))}
                  </SelectGroup>
                </SelectContent>
              </Select>
            )}
          </div>

          {selectedCourseId !== null && (
            <div className='space-y-2'>
              <span className='text-sm font-medium'>选择章节</span>
              {chaptersQuery.isPending ? (
                <div className='space-y-2'>
                  {[0, 1, 2].map((index) => <Skeleton key={index} className='h-11 w-full' />)}
                </div>
              ) : chaptersQuery.isError ? (
                <PageError
                  title='章节加载失败'
                  description={apiErrorMessage(chaptersQuery.error, '请稍后重试')}
                  onRetry={() => void chaptersQuery.refetch()}
                  retrying={chaptersQuery.isFetching}
                />
              ) : chapters.length === 0 ? (
                <EmptyState title='该课程暂无章节' />
              ) : (
                <>
                  <div className='grid gap-2'>
                    {chapters.map((chapter) => {
                      const hasContent = Boolean(chapter.content && chapter.content.length > 100)
                      return (
                        <label
                          key={chapter.chapter_id}
                          htmlFor={`chapter-${chapter.chapter_id}`}
                          className='flex cursor-pointer items-start gap-2 rounded-md border p-3 text-sm transition hover:bg-muted/40'
                        >
                          <Checkbox
                            id={`chapter-${chapter.chapter_id}`}
                            className='mt-0.5'
                            checked={selectedChapterIds.includes(chapter.chapter_id)}
                            onCheckedChange={(checked) => toggleChapter(chapter.chapter_id, checked === true)}
                          />
                          <span className='flex flex-wrap items-center gap-2'>
                            <span>{chapter.title}</span>
                            {hasContent && <Badge variant='success'>已有内容</Badge>}
                          </span>
                        </label>
                      )
                    })}
                  </div>
                  <div className='flex items-center gap-2'>
                    <Button type='button' size='sm' onClick={selectAll}>全选</Button>
                    <Button type='button' variant='ghost' size='sm' onClick={selectNone}>取消全选</Button>
                  </div>
                </>
              )}
            </div>
          )}

          <div className='flex flex-wrap items-center gap-3'>
            <Button
              type='button'
              size='lg'
              onClick={() => void handleGenerate()}
              disabled={!selectedCourseId || selectedChapterIds.length === 0 || generating || isRunning}
            >
              {isRunning || generating ? <Loader2 className='animate-spin' /> : <WandSparkles />}
              {isRunning ? '生成中...' : '开始生成'}
            </Button>
            {isRunning && (
              <span className='flex items-center gap-1 text-sm text-muted-foreground'>
                <Loader2 className='size-4 animate-spin' />正在生成，请勿重复提交
              </span>
            )}
          </div>
        </div>
      </SectionCard>

      {task && (
        <SectionCard
          title='生成进度'
          actions={
            (phase === 'timeout' || phase === 'error') ? (
              <Button variant='outline' size='sm' onClick={retry}>
                <RefreshCw />重试查询
              </Button>
            ) : undefined
          }
        >
          <div className='space-y-4'>
            <div className='space-y-2'>
              <div
                className='h-3 w-full overflow-hidden rounded-full bg-muted'
                role='progressbar'
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={progressPercent}
                aria-label='生成进度'
              >
                <div
                  className={cn(
                    'h-full rounded-full transition-all',
                    phase === 'completed'
                      ? 'bg-success'
                      : phase === 'failed' || phase === 'timeout' || phase === 'error'
                        ? 'bg-destructive'
                        : 'bg-primary'
                  )}
                  style={{ width: `${progressPercent}%` }}
                />
              </div>
              <div className='flex flex-wrap items-center justify-between gap-2 text-sm text-muted-foreground'>
                <span>{task.total > 0 ? `已完成 ${task.completed ?? 0} / ${task.total} 个章节` : '等待章节进度…'}</span>
                <span
                  className={cn(
                    'flex items-center gap-1',
                    phase === 'completed'
                      ? 'text-success'
                      : phase === 'failed' || phase === 'timeout' || phase === 'error'
                        ? 'text-destructive'
                        : 'text-primary'
                  )}
                >
                  {renderPhaseStatus(phase)}
                </span>
              </div>
              {errorMessage && <p className='text-sm text-destructive' role='alert'>{errorMessage}</p>}
            </div>

            {results.length > 0 && (
              <div className='space-y-2'>
                {results.map((item) => {
                  const success = item.status === 'success'
                  return (
                    <div
                      key={item.chapter_id}
                      className={cn(
                        'flex flex-wrap items-center gap-2 rounded-md border p-3 text-sm',
                        success ? 'border-success/30 bg-success/10' : 'border-destructive/30 bg-destructive/10'
                      )}
                    >
                      {success ? <CircleCheck className='size-4 shrink-0 text-success' /> : <CircleX className='size-4 shrink-0 text-destructive' />}
                      <span className='min-w-28 flex-1'>{item.title}</span>
                      <Badge variant={success ? 'success' : 'destructive'}>{success ? '生成成功' : '生成失败'}</Badge>
                      {success && item.content && (
                        <Button
                          variant='link'
                          size='sm'
                          className='h-auto px-2'
                          onClick={() => setPreview({ title: item.title, content: item.content ?? '' })}
                        >
                          预览
                        </Button>
                      )}
                      {item.error && <span className='text-xs text-destructive'>{item.error}</span>}
                    </div>
                  )
                })}
              </div>
            )}
          </div>
        </SectionCard>
      )}

      <Dialog open={preview !== null} onOpenChange={(open) => { if (!open) setPreview(null) }}>
        <DialogContent className='flex max-h-[85vh] flex-col overflow-hidden sm:max-w-3xl'>
          <DialogHeader>
            <DialogTitle>预览 - {preview?.title ?? ''}</DialogTitle>
            <DialogDescription>与学员端章节正文同一渲染器（含代码高亮）。</DialogDescription>
          </DialogHeader>
          <div className='min-h-0 flex-1 overflow-y-auto rounded-md border bg-muted/20 p-4'>
            {preview && <MarkdownContent content={preview.content} subset='chapter' />}
          </div>
        </DialogContent>
      </Dialog>
    </Page>
  )
}
