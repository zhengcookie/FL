import { useEffect, useRef, useState } from 'react'
import { useParams } from '@tanstack/react-router'
import { useQuery } from '@tanstack/react-query'
import { Loader2 } from 'lucide-react'
import { apiErrorMessage, apiErrorStatus } from '@/api/client'
import { recruitApi } from '@/api/recruit'
import { Page } from '@/components/page'
import { AppLink } from '@/components/app-link'
import { EmptyState, PageError, TableSkeleton } from '@/components/feedback-states'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { formatDateTime } from '@/lib/format'
import { companyAvailability } from '@/utils/contactRequestStatus'
import { ContactDetails } from './contact-details'
import { ContactRequestDialog } from './contact-request-dialog'
import { OnlineResumePdf } from './online-resume-pdf'
import { recruitKeys } from './api'
import { isNoContactGrant } from './helpers'
import { RECRUIT_PATHS } from './paths'

export function RecruitResumeDetailPage() {
  const params = useParams({ strict: false }) as { id?: string }
  const id = String(params.id ?? '')
  const [showDialog, setShowDialog] = useState(false)
  const pollTriesRef = useRef(0)

  const resumeQuery = useQuery({
    queryKey: recruitKeys.resume(id),
    queryFn: () => recruitApi.getResume(id),
    enabled: Boolean(id),
  })
  const resume = resumeQuery.data ?? null
  const studentUserId = resume?.user_id ?? 0

  useEffect(() => {
    pollTriesRef.current = 0
  }, [resume?.contact_state, resume?.user_id])

  // 联系方式：pending/approved 时轮询（10s）；未授权（403 / 无有效授权）按「暂时没有明文」处理，不算错误。
  const contactQuery = useQuery({
    queryKey: recruitKeys.contact(studentUserId),
    queryFn: async () => {
      pollTriesRef.current += 1
      try {
        return await recruitApi.getContact(studentUserId)
      } catch (error) {
        if (isNoContactGrant(error)) return null
        throw error
      }
    },
    enabled: studentUserId > 0,
    retry: false,
    refetchInterval: (query) => {
      const state = resume?.contact_state
      if (state !== 'pending' && state !== 'approved') return false
      if (query.state.data) return false
      if (query.state.status === 'error') return false
      const maxTries = state === 'pending' ? 60 : 6
      if (pollTriesRef.current >= maxTries) return false
      return 10_000
    },
  })
  const contact = contactQuery.data ?? null
  const contactError = contactQuery.isError
    ? apiErrorMessage(contactQuery.error, '联系方式加载失败')
    : ''
  const availability = companyAvailability(resume?.company_disabled)

  if (!id) {
    return (
      <Page>
        <div>
          <AppLink href={RECRUIT_PATHS.resumes} className='text-sm text-muted-foreground hover:underline'>
            ← 返回简历库
          </AppLink>
        </div>
        <EmptyState title='未找到该简历' />
      </Page>
    )
  }

  return (
    <Page>
      <div>
        <AppLink href={RECRUIT_PATHS.resumes} className='text-sm text-muted-foreground hover:underline'>
          ← 返回简历库
        </AppLink>
      </div>
      {resumeQuery.isPending ? (
        <div className='rounded-xl border p-4'>
          <TableSkeleton rows={4} columns={2} />
        </div>
      ) : resumeQuery.isError ? (
        apiErrorStatus(resumeQuery.error) === 404 ? (
          <EmptyState title='未找到该简历' />
        ) : (
          <PageError
            title='简历加载失败'
            description='网络或服务端异常，可重试'
            onRetry={() => void resumeQuery.refetch()}
            retrying={resumeQuery.isFetching}
          />
        )
      ) : resume ? (
        <Card className='gap-4 p-6'>
          <div className='space-y-1'>
            <h1 className='text-lg font-semibold'>
              {resume.real_name || resume.real_name_masked || '学员简历'}
            </h1>
            <p className='text-sm text-muted-foreground'>更新于 {formatDateTime(resume.updated_at)}</p>
          </div>
          <OnlineResumePdf studentUserId={resume.user_id} errorText='简历 PDF 加载失败' />
          <div className='space-y-2'>
            {!contact && (
              <>
                {resume.contact_state !== 'pending' && !availability && (
                  <Button
                    size='sm'
                    onClick={() => setShowDialog(true)}
                    disabled={contactQuery.isFetching}
                  >
                    {contactQuery.isFetching && <Loader2 className='animate-spin' />}
                    申请交换联系方式
                  </Button>
                )}
                {resume.contact_state === 'pending' && (
                  <Button size='sm' disabled>
                    等待学员处理中
                  </Button>
                )}
                {availability && <p className='text-xs text-muted-foreground'>{availability.label}</p>}
                {contactError && (
                  <p className='text-xs text-destructive'>
                    {contactError}
                    <button
                      type='button'
                      className='ml-1 underline'
                      onClick={() => void contactQuery.refetch()}
                    >
                      重试
                    </button>
                  </p>
                )}
                {!contactError && resume.contact_state === 'pending' && (
                  <p className='text-xs text-muted-foreground'>申请已提交，学员处理后即可查看联系方式</p>
                )}
              </>
            )}
            {contact && (
              <ContactDetails
                contact={contact}
                title='已授权联系信息'
                fileLabel='PDF'
                linkLabel='查看 PDF'
                showMedia
              />
            )}
          </div>
          <ContactRequestDialog
            open={showDialog}
            onOpenChange={setShowDialog}
            studentUserId={resume.user_id}
            resumeId={id}
          />
        </Card>
      ) : (
        <EmptyState title='未找到该简历' />
      )}
    </Page>
  )
}
