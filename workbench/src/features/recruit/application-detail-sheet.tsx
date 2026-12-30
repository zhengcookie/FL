import { useEffect, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import { apiErrorMessage } from '@/api/client'
import { jobApi, type JobApplication } from '@/api/job'
import { recruitApi } from '@/api/recruit'
import { StatusBadge } from '@/components/status-badge'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { Button } from '@/components/ui/button'
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { formatDateTime } from '@/lib/format'
import { describeApplication } from '@/utils/applicationStatus'
import { ContactDetails } from './contact-details'
import { isResumeUpdated } from './helpers'
import { OnlineResumePdf } from './online-resume-pdf'
import { recruitKeys } from './api'

export function ApplicationDetailSheet({
  application,
  jobId,
  onOpenChange,
}: {
  application: JobApplication | null
  jobId: number
  onOpenChange: (open: boolean) => void
}) {
  const queryClient = useQueryClient()
  const applicationId = application?.id ?? 0
  const studentUserId = application?.student_user_id ?? 0
  const [confirmReject, setConfirmReject] = useState(false)

  useEffect(() => {
    setConfirmReject(false)
  }, [applicationId])

  const detailQuery = useQuery({
    queryKey: recruitKeys.applicationDetail(applicationId),
    queryFn: () => jobApi.getApplicationDetail(applicationId),
    enabled: applicationId > 0,
  })

  // 打开详情会留痕（已读），读后刷新列表中的未读计数。
  useEffect(() => {
    if (!application) return
    if (detailQuery.data?.employer_viewed_at && !application.employer_viewed_at) {
      void queryClient.invalidateQueries({ queryKey: recruitKeys.applications(jobId) })
    }
  }, [application, detailQuery.data, jobId, queryClient])

  const contactQuery = useQuery({
    queryKey: recruitKeys.contact(studentUserId),
    queryFn: () => recruitApi.getContact(studentUserId),
    enabled: applicationId > 0,
    retry: false,
  })

  const rejectMutation = useMutation({
    mutationFn: (id: number) => jobApi.rejectApplication(id),
    onSuccess: () => {
      toast.success('已标记为不合适')
      void queryClient.invalidateQueries({ queryKey: recruitKeys.applications(jobId) })
      if (applicationId > 0) {
        void queryClient.invalidateQueries({ queryKey: recruitKeys.applicationDetail(applicationId) })
      }
    },
    onError: (error) => toast.error(apiErrorMessage(error, '操作失败')),
  })

  const current = detailQuery.data ?? application
  const status = current ? describeApplication(current.status) : null

  return (
    <>
      <Sheet open={application !== null} onOpenChange={onOpenChange}>
        <SheetContent side='right' className='w-full overflow-y-auto sm:max-w-lg'>
          <SheetHeader>
            <SheetTitle>投递详情</SheetTitle>
            <SheetDescription>查看候选人投递与联系方式。</SheetDescription>
          </SheetHeader>
          {current && status && (
            <div className='flex flex-col gap-3 px-4 pb-4 text-sm'>
              <div className='flex flex-wrap items-center gap-2'>
                <span className='font-semibold'>{current.student_real_name_masked || '匿名学员'}</span>
                <StatusBadge label={status.label} tone={status.tone} />
              </div>
              <div className='text-xs text-muted-foreground'>投递于 {formatDateTime(current.created_at)}</div>
              {isResumeUpdated(current) && (
                <div className='text-xs text-warning'>该候选人自你收到投递后又更新过简历</div>
              )}
              {detailQuery.isError && (
                <div className='text-xs text-destructive'>
                  详情刷新失败：{apiErrorMessage(detailQuery.error, '请稍后重试')}
                  <button type='button' className='ml-1 underline' onClick={() => void detailQuery.refetch()}>重试</button>
                </div>
              )}
              {current.student_user_id ? (
                <OnlineResumePdf studentUserId={current.student_user_id} />
              ) : null}
              {contactQuery.data ? (
                <ContactDetails
                  contact={contactQuery.data}
                  title='联系方式（投递即授权）'
                  fileLabel='附件'
                  linkLabel='下载上传简历'
                />
              ) : contactQuery.isPending || contactQuery.isFetching ? (
                <div className='text-xs text-muted-foreground'>联系方式加载中…</div>
              ) : contactQuery.isError ? (
                <div className='text-xs text-destructive'>
                  {apiErrorMessage(contactQuery.error, '联系方式不可用')}
                  <button type='button' className='ml-1 underline' onClick={() => void contactQuery.refetch()}>重试</button>
                </div>
              ) : null}
              {current.status === 'applied' && (
                <Button
                  variant='destructive'
                  size='sm'
                  className='w-fit'
                  disabled={rejectMutation.isPending}
                  onClick={() => setConfirmReject(true)}
                >
                  {rejectMutation.isPending && <Loader2 className='animate-spin' />}
                  标记不合适
                </Button>
              )}
            </div>
          )}
        </SheetContent>
      </Sheet>
      <ConfirmDialog
        open={confirmReject && current !== null}
        onOpenChange={(open) => {
          if (!open && !rejectMutation.isPending) setConfirmReject(false)
        }}
        title='标记不合适'
        desc={current ? `确认将「${current.student_real_name_masked || '匿名学员'}」的投递标记为不合适吗？` : ''}
        confirmText='标记不合适'
        destructive
        isLoading={rejectMutation.isPending}
        handleConfirm={() => {
          if (!current) return
          rejectMutation.mutate(current.id, { onSettled: () => setConfirmReject(false) })
        }}
      />
    </>
  )
}
