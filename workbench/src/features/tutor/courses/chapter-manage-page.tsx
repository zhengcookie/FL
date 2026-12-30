import { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useParams } from '@tanstack/react-router'
import { ArrowLeft, ArrowRight, Clock, FileText, Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import { apiErrorMessage } from '@/api/client'
import { tutorApi } from '@/api/tutor'
import { cn } from '@/lib/utils'
import { AppLink } from '@/components/app-link'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { Page, PageHeader } from '@/components/page'
import { EmptyState, PageError } from '@/components/feedback-states'
import { StatusBadge } from '@/components/status-badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { tutorKeys } from './query-keys'
import { contentTypeLabel, contentTypeTone, readNumberParam } from './shared'

export function TutorChapterManagePage() {
  const params = useParams({ strict: false })
  const courseId = readNumberParam(params, 'id')
  const queryClient = useQueryClient()
  const [claiming, setClaiming] = useState(false)
  const [releasing, setReleasing] = useState(false)
  const [confirmReleaseOpen, setConfirmReleaseOpen] = useState(false)

  const chaptersQuery = useQuery({
    queryKey: tutorKeys.courseChapters(courseId),
    queryFn: () => tutorApi.getCourseChapters(courseId),
    enabled: courseId > 0,
  })
  const claimantsQuery = useQuery({
    queryKey: tutorKeys.claimants(courseId),
    queryFn: () => tutorApi.getCourseClaimants(courseId),
    enabled: courseId > 0,
  })

  if (!courseId) {
    return (
      <Page>
        <PageHeader title='章节管理' />
        <EmptyState
          title='课程不存在或链接有误'
          description='请返回课程列表重新选择课程。'
          action={
            <Button asChild variant='outline' size='sm'>
              <AppLink href='/training/tutor/courses'>返回课程列表</AppLink>
            </Button>
          }
        />
      </Page>
    )
  }

  const courseInfo = chaptersQuery.data?.course ?? null
  const chapters = chaptersQuery.data?.chapters ?? []
  const pageTitle = courseInfo?.name ? `${courseInfo.name} · 章节管理` : '章节管理'
  const claimData = claimantsQuery.data
  const claimedByMe = claimData?.claimed_by_me ?? false
  const otherClaimants = (claimData?.claimants ?? []).filter((claimant) => !claimant.is_me)
  const showClaimBar = Boolean(claimData) || claimantsQuery.isError

  function invalidateClaims() {
    void queryClient.invalidateQueries({ queryKey: tutorKeys.claimants(courseId) })
    void queryClient.invalidateQueries({ queryKey: tutorKeys.coursesAll })
    void queryClient.invalidateQueries({ queryKey: tutorKeys.dashboard() })
  }

  async function handleClaim() {
    if (claiming) return
    setClaiming(true)
    try {
      await tutorApi.claimCourse(courseId)
      toast.success('已认领，可以开始编辑章节')
    } catch (error) {
      toast.error(apiErrorMessage(error, '认领课程失败'))
    } finally {
      setClaiming(false)
      invalidateClaims()
    }
  }

  async function handleRelease() {
    if (releasing) return
    setReleasing(true)
    try {
      await tutorApi.releaseCourseClaim(courseId)
      toast.success('已退出认领')
    } catch (error) {
      toast.error(apiErrorMessage(error, '退出认领失败'))
    } finally {
      setReleasing(false)
      setConfirmReleaseOpen(false)
      invalidateClaims()
    }
  }

  return (
    <Page>
      <div className='flex items-center gap-1'>
        <Button variant='ghost' size='sm' asChild>
          <AppLink href='/training/tutor/courses'>
            <ArrowLeft /> 返回课程列表
          </AppLink>
        </Button>
      </div>
      <PageHeader
        title={pageTitle}
        description={chapters.length > 0 ? `共 ${chapters.length} 个章节` : undefined}
      />
      <p className='-mt-3 text-sm text-muted-foreground'>点击章节进入编辑，可修改正文、上传与预览多种类型内容</p>

      {showClaimBar && (
        <div
          className={cn(
            'flex flex-wrap items-center justify-between gap-3 rounded-lg border px-4 py-3 text-sm',
            !claimantsQuery.isError && claimedByMe ? 'bg-muted/40' : 'border-warning/40 bg-warning/10'
          )}
        >
          <div className='min-w-0'>
            {claimantsQuery.isError ? (
              <>
                <span className='font-medium'>认领状态加载失败</span>
                <span className='text-muted-foreground'>；不影响浏览章节，写操作仍会按后端校验拒绝</span>
              </>
            ) : claimedByMe ? (
              <>
                <span className='font-medium'>你已认领本课程</span>
                {otherClaimants.length ? (
                  <span className='text-muted-foreground'>
                    ；同事：{otherClaimants.map((claimant) => claimant.tutor_name).join('、')} 也在编
                  </span>
                ) : (
                  <span className='text-muted-foreground'>；暂无其他讲师共认</span>
                )}
              </>
            ) : (
              <>
                <span className='font-medium'>认领本课程后才能编辑章节</span>
                <span className='text-muted-foreground'>；现在可以先浏览内容再决定</span>
              </>
            )}
          </div>
          <div className='flex shrink-0 items-center gap-2'>
            {claimantsQuery.isError ? (
              <Button
                size='sm'
                variant='outline'
                disabled={claimantsQuery.isFetching}
                onClick={() => void claimantsQuery.refetch()}
              >
                {claimantsQuery.isFetching && <Loader2 className='animate-spin' />} 重试
              </Button>
            ) : !claimedByMe ? (
              <Button size='sm' disabled={claiming} onClick={() => void handleClaim()}>
                {claiming && <Loader2 className='animate-spin' />} 认领课程
              </Button>
            ) : (
              <Button size='sm' variant='outline' disabled={releasing} onClick={() => setConfirmReleaseOpen(true)}>
                {releasing && <Loader2 className='animate-spin' />} 退出认领
              </Button>
            )}
          </div>
        </div>
      )}

      {chaptersQuery.isPending ? (
        <div className='flex flex-col gap-3'>
          {Array.from({ length: 5 }).map((_, index) => (
            <Skeleton key={index} className='h-[72px] rounded-xl' />
          ))}
        </div>
      ) : chaptersQuery.isError ? (
        <PageError
          title='章节加载失败'
          description='未能获取该课程的章节列表，请检查网络后重试。'
          onRetry={() => void chaptersQuery.refetch()}
          retrying={chaptersQuery.isFetching}
        />
      ) : chapters.length === 0 ? (
        <EmptyState
          title='暂无章节'
          action={
            <Button asChild variant='outline' size='sm'>
              <AppLink href='/training/tutor/courses'>返回课程列表</AppLink>
            </Button>
          }
        />
      ) : (
        <div className='flex flex-col gap-3'>
          {chapters.map((chapter, index) => (
            <AppLink
              key={chapter.chapter_id}
              href={`/training/tutor/course/${courseId}/chapter/${chapter.chapter_id}`}
              className='block no-underline'
            >
              <Card className='flex-row items-center gap-4 px-4 py-3 transition-colors hover:border-ring'>
                <span className='grid size-9 shrink-0 place-items-center rounded-full bg-muted text-sm font-semibold text-muted-foreground'>
                  {String(index + 1).padStart(2, '0')}
                </span>
                <div className='min-w-0 flex-1'>
                  <p className='truncate text-base font-medium text-foreground'>{chapter.title}</p>
                  <div className='mt-2 flex flex-wrap items-center gap-3'>
                    <StatusBadge
                      label={contentTypeLabel(chapter.content_type)}
                      tone={contentTypeTone(chapter.content_type)}
                    />
                    {chapter.duration ? (
                      <span className='inline-flex items-center gap-1 text-xs text-muted-foreground'>
                        <Clock className='size-3.5' /> {chapter.duration}分钟
                      </span>
                    ) : null}
                    {(chapter.files?.length ?? 0) > 0 ? (
                      <span className='inline-flex items-center gap-1 text-xs text-muted-foreground'>
                        <FileText className='size-3.5' /> {chapter.files?.length} 个文件
                      </span>
                    ) : null}
                    {chapter.content ? (
                      <span className='inline-flex items-center gap-1 text-xs text-success'>含正文</span>
                    ) : null}
                  </div>
                </div>
                <ArrowRight className='size-4 shrink-0 text-muted-foreground max-sm:hidden' />
              </Card>
            </AppLink>
          ))}
        </div>
      )}

      <ConfirmDialog
        open={confirmReleaseOpen}
        onOpenChange={setConfirmReleaseOpen}
        title='退出认领'
        desc='退出后你不能再编辑本课程；已写章节的归属与在审内容不受影响。'
        confirmText='退出认领'
        cancelBtnText='取消'
        isLoading={releasing}
        handleConfirm={() => void handleRelease()}
      />
    </Page>
  )
}
