import { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useNavigate, useParams } from '@tanstack/react-router'
import { ArrowLeft, ArrowRight, FileText, Loader2, Pencil, TriangleAlert, Upload, Video } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { toast } from 'sonner'
import { apiErrorStatus } from '@/api/client'
import { tutorApi, type ChapterFileDTO } from '@/api/tutor'
import { cn } from '@/lib/utils'
import { AppLink } from '@/components/app-link'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { EmptyState, PageError } from '@/components/feedback-states'
import { Page, PageHeader } from '@/components/page'
import { StatusBadge } from '@/components/status-badge'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { ChapterContentTab } from './chapter-content-tab'
import { ChapterMediaPanel } from './chapter-media-tab'
import { ChapterMetaDialog } from './meta-dialog'
import { FileUploadDialog, type UploadAllResult } from './file-upload-dialog'
import { LibraryPickerDialog } from './library-picker-dialog'
import { PublishPreviewDialog } from './publish-preview-dialog'
import { tutorKeys } from './query-keys'
import { CONTENT_TYPE_ORDER, readNumberParam, reviewDescriptorOf } from './shared'
import { useChapterEditing } from './use-chapter-editing'

const TYPE_CONFIG: Record<string, { label: string; icon: LucideIcon; iconClass: string }> = {
  video: { label: '视频', icon: Video, iconClass: 'text-destructive' },
  document: { label: '文档', icon: FileText, iconClass: 'text-muted-foreground' },
  ppt: { label: 'PPT', icon: FileText, iconClass: 'text-warning' },
}

export function TutorChapterEditPage() {
  const params = useParams({ strict: false })
  const courseId = readNumberParam(params, 'courseId')
  const chapterId = readNumberParam(params, 'chapterId')
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const session = useChapterEditing(chapterId, courseId)
  const { detail, reviewSnapshot, canWrite, contentChanged, claimState, claiming } = session

  const courseQuery = useQuery({
    queryKey: tutorKeys.courseChapters(courseId),
    queryFn: () => tutorApi.getCourseChapters(courseId),
    enabled: courseId > 0,
  })

  const [previewOpen, setPreviewOpen] = useState(false)
  const [previewContent, setPreviewContent] = useState('')
  const [previewSource, setPreviewSource] = useState<'working' | 'review'>('working')
  const [metaOpen, setMetaOpen] = useState(false)
  const [confirmReviewOpen, setConfirmReviewOpen] = useState(false)
  const [uploadOpen, setUploadOpen] = useState(false)
  const [uploadType, setUploadType] = useState('')
  const [libraryOpen, setLibraryOpen] = useState(false)
  const [libraryMode, setLibraryMode] = useState<'attach' | 'swap'>('attach')
  const [libraryType, setLibraryType] = useState('video')
  const [librarySwapOldId, setLibrarySwapOldId] = useState<number | null>(null)

  const courseName = courseQuery.data?.course?.name || ''
  const chapters = courseQuery.data?.chapters ?? []
  const backHref = courseId > 0 ? `/training/tutor/course/${courseId}/chapters` : '/training/tutor/courses'

  const missingPage = (
    <Page>
      <PageHeader title='章节编辑' />
      <EmptyState
        title='章节不存在或已删除'
        description='该章节可能已被移除，或链接中的章节编号有误。'
        action={
          <Button asChild variant='outline' size='sm'>
            <AppLink href={backHref}>返回章节列表</AppLink>
          </Button>
        }
      />
    </Page>
  )

  if (!chapterId) return missingPage
  if (session.detailLoading) {
    return (
      <Page>
        <Skeleton className='h-8 w-48' />
        <Skeleton className='h-[520px] w-full rounded-xl' />
      </Page>
    )
  }
  if (session.detailError && !detail) {
    if (apiErrorStatus(session.detailError) === 404) return missingPage
    return (
      <Page>
        <PageHeader title='章节编辑' />
        <PageError
          title='章节加载失败'
          description='未能读取章节内容，请检查网络后重试。'
          onRetry={() => void session.detailRefetch()}
          retrying={session.detailFetching}
        />
      </Page>
    )
  }
  if (!detail) return missingPage

  const review = reviewDescriptorOf(detail.review_status)
  const prevTitle = detail.previous_chapter_id
    ? chapters.find((chapter) => chapter.chapter_id === detail.previous_chapter_id)?.title ?? ''
    : ''
  const nextTitle = detail.next_chapter_id
    ? chapters.find((chapter) => chapter.chapter_id === detail.next_chapter_id)?.title ?? ''
    : ''
  const typeGroups = CONTENT_TYPE_ORDER.map((type) => {
    const config = TYPE_CONFIG[type]
    return {
      type,
      label: config?.label || type,
      icon: config?.icon || FileText,
      iconClass: config?.iconClass || 'text-muted-foreground',
      files: session.chapterFiles.filter((file) => (file.content_type || 'document') === type),
    }
  })
  const uploadTypeLabel = TYPE_CONFIG[uploadType]?.label || ''

  function goToChapter(targetId?: number | null) {
    if (!targetId) return
    navigate({ href: `/training/tutor/course/${courseId}/chapter/${targetId}` })
  }

  function openPreview() {
    setPreviewSource('working')
    setPreviewContent(session.editContent)
    setPreviewOpen(true)
  }

  function openReviewSnapshotPreview() {
    if (!reviewSnapshot) return
    setPreviewSource('review')
    setPreviewContent(reviewSnapshot.content)
    setPreviewOpen(true)
  }

  function handleSubmitReviewClick() {
    if (!detail) return
    if (!canWrite || session.submittingReview || detail.review_status === 'pending') return
    if (contentChanged) {
      toast.warning('请先保存正文后再提交审核')
      return
    }
    setConfirmReviewOpen(true)
  }

  function handleConfirmSubmitReview() {
    setConfirmReviewOpen(false)
    void session.submitReview()
  }

  function openUpload(type: string) {
    setUploadType(type)
    setUploadOpen(true)
  }

  function openLibrary(type: string, swapOld?: ChapterFileDTO) {
    setLibraryType(type)
    setLibraryMode(swapOld ? 'swap' : 'attach')
    setLibrarySwapOldId(swapOld?.file_id ?? null)
    setLibraryOpen(true)
  }

  function handleUploadAll(result: UploadAllResult) {
    if (result.failed === 0) {
      toast.success(`全部上传成功，共${result.total}个文件`)
    } else {
      toast.warning(`上传完成：成功${result.success}个，失败${result.failed}个`)
    }
    void queryClient.invalidateQueries({ queryKey: tutorKeys.courseChapters(courseId) })
    void session.refreshFiles()
  }

  async function handleLibraryDone() {
    void queryClient.invalidateQueries({ queryKey: tutorKeys.courseChapters(courseId) })
    await session.refreshFiles()
  }

  return (
    <Page className='pb-15'>
      <div className='flex items-center gap-1'>
        <Button variant='ghost' size='sm' asChild>
          <AppLink href={backHref}>
            <ArrowLeft /> 返回章节列表
          </AppLink>
        </Button>
      </div>

      <PageHeader
        title={detail.title}
        description={courseName || undefined}
        actions={
          <>
            {review && <StatusBadge label={review.label} tone={review.tone} />}
            <Button
              size='sm'
              disabled={!canWrite || detail.review_status === 'pending' || session.submittingReview}
              onClick={handleSubmitReviewClick}
            >
              {session.submittingReview ? <Loader2 className='animate-spin' /> : <Upload />} 提交审核
            </Button>
            <Button size='sm' variant='outline' disabled={!canWrite} onClick={() => setMetaOpen(true)}>
              <Pencil /> 编辑信息
            </Button>
          </>
        }
      />

      {detail.review_status === 'draft' && detail.reject_reason && (
        <div className='rounded-lg border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive'>
          上次驳回理由：{detail.reject_reason}
        </div>
      )}

      {claimState === 'unclaimed' && (
        <div className='flex flex-wrap items-center justify-between gap-3 rounded-lg border border-warning/40 bg-warning/10 px-4 py-3 text-sm'>
          <span>认领本课程后才能编辑章节；现在可以先浏览内容</span>
          <Button size='sm' disabled={claiming} onClick={() => void session.claimCourse()}>
            {claiming && <Loader2 className='animate-spin' />} 认领课程
          </Button>
        </div>
      )}

      <Card className='gap-4 py-4'>
        <CardContent className='px-4'>
          <Tabs value={session.activeTab} onValueChange={session.changeTab}>
            <TabsList className='w-full justify-start overflow-x-auto'>
              <TabsTrigger value='content'>图文</TabsTrigger>
              {typeGroups.map((group) => {
                const Icon = group.icon
                return (
                  <TabsTrigger key={group.type} value={group.type} className='gap-1.5'>
                    <Icon className={cn('size-4', group.iconClass)} />
                    {group.label}
                    <Badge variant='secondary'>{group.files.length}</Badge>
                  </TabsTrigger>
                )
              })}
            </TabsList>
            <TabsContent value='content' className='pt-2'>
              <ChapterContentTab
                chapterId={detail.chapter_id}
                content={session.editContent}
                onChange={session.setEditContent}
                contentChanged={contentChanged}
                canWrite={canWrite}
                savingContent={session.savingContent}
                onSave={() => void session.saveContent()}
                onPreview={openPreview}
              />
            </TabsContent>
            {typeGroups.map((group) => (
              <TabsContent key={group.type} value={group.type} className='pt-2'>
                <ChapterMediaPanel
                  chapterId={detail.chapter_id}
                  type={group.type}
                  label={group.label}
                  files={group.files}
                  selectedFile={session.selectedFile}
                  selectedFileKey={session.selectedFileKey}
                  canWrite={canWrite}
                  onSelectFile={session.selectFile}
                  onRefreshFiles={session.refreshFiles}
                  onOpenUpload={openUpload}
                  onOpenLibrary={openLibrary}
                />
              </TabsContent>
            ))}
          </Tabs>
        </CardContent>
      </Card>

      {reviewSnapshot ? (
        <section className='rounded-xl border bg-card p-4'>
          <div className='flex flex-wrap items-center justify-between gap-3'>
            <div>
              <h3 className='text-sm font-semibold'>在审快照</h3>
              <p className='mt-1 text-xs text-muted-foreground'>
                本次送审时冻结的正文与文件；当前编辑只改动工作副本。
              </p>
            </div>
            <Button size='sm' variant='outline' onClick={openReviewSnapshotPreview}>
              预览在审快照
            </Button>
          </div>
          <div className='mt-4 text-sm font-medium'>冻结文件清单（{reviewSnapshot.files.length}）</div>
          {reviewSnapshot.files.length ? (
            <ul className='mt-2 list-disc pl-5 text-sm text-muted-foreground'>
              {reviewSnapshot.files.map((file) => (
                <li key={`${file.source || 'chapter_file'}-${file.file_id}`}>{file.file_name}</li>
              ))}
            </ul>
          ) : (
            <div className='mt-2 text-sm text-muted-foreground'>本章节无附件</div>
          )}
        </section>
      ) : detail.review_status === 'pending' ? (
        <Alert className='border-warning/40 bg-warning/10'>
          <TriangleAlert />
          <AlertTitle>在审快照不可用</AlertTitle>
          <AlertDescription>
            未能读取本次送审的冻结正文与文件；当前编辑器仅为工作副本，请刷新页面重试。
          </AlertDescription>
        </Alert>
      ) : null}

      <nav className='flex items-center justify-between gap-4 border-t pt-4 max-md:flex-col'>
        <div className='max-w-[48%] flex-1 max-md:max-w-full'>
          <Button
            variant='ghost'
            className='h-auto w-full justify-start px-4 py-3 text-left'
            disabled={!detail.previous_chapter_id}
            onClick={() => goToChapter(detail.previous_chapter_id)}
          >
            <ArrowLeft />
            {detail.previous_chapter_id ? (
              <span className='flex flex-col items-start'>
                <span className='text-xs text-muted-foreground'>上一章节</span>
                <span className='mt-0.5 text-sm font-medium'>{prevTitle}</span>
              </span>
            ) : (
              <span className='text-xs text-muted-foreground'>没有上一章节</span>
            )}
          </Button>
        </div>
        <div className='flex max-w-[48%] flex-1 justify-end max-md:max-w-full max-md:justify-start'>
          <Button
            variant='ghost'
            className='h-auto w-full justify-end px-4 py-3 text-right max-md:justify-start max-md:text-left'
            disabled={!detail.next_chapter_id}
            onClick={() => goToChapter(detail.next_chapter_id)}
          >
            {detail.next_chapter_id ? (
              <span className='flex flex-col items-end max-md:items-start'>
                <span className='text-xs text-muted-foreground'>下一章节</span>
                <span className='mt-0.5 text-sm font-medium'>{nextTitle}</span>
              </span>
            ) : (
              <span className='text-xs text-muted-foreground'>没有下一章节</span>
            )}
            <ArrowRight />
          </Button>
        </div>
      </nav>

      <ChapterMetaDialog open={metaOpen} onOpenChange={setMetaOpen} detail={detail} />
      <PublishPreviewDialog
        open={previewOpen}
        onOpenChange={setPreviewOpen}
        content={previewContent}
        title={previewSource === 'review' ? '在审快照预览' : '发布端预览'}
        subtitle={
          previewSource === 'review'
            ? '送审时冻结的正文，与当前工作副本相互独立。'
            : '与 Web 学员端章节正文同一渲染器：表格 / 代码高亮 / 公式。'
        }
      />
      <FileUploadDialog
        open={uploadOpen}
        onOpenChange={setUploadOpen}
        chapterId={detail.chapter_id}
        initialFilter={uploadType}
        typeLabel={uploadTypeLabel}
        onUploadAll={handleUploadAll}
      />
      <LibraryPickerDialog
        open={libraryOpen}
        onOpenChange={setLibraryOpen}
        chapterId={detail.chapter_id}
        mode={libraryMode}
        contentType={libraryType}
        swapOldId={librarySwapOldId}
        canWrite={canWrite}
        onDone={handleLibraryDone}
      />
      <ConfirmDialog
        open={confirmReviewOpen}
        onOpenChange={setConfirmReviewOpen}
        title='提交审核'
        desc='提交后将冻结已保存正文与文件清单进入审核（后续改动不影响在审版本），确认提交？'
        confirmText='提交审核'
        cancelBtnText='取消'
        isLoading={session.submittingReview}
        handleConfirm={handleConfirmSubmitReview}
      />
    </Page>
  )
}
