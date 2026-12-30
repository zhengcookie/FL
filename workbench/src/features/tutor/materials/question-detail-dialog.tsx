import type { TutorQuestion } from './helpers'
import { resolveFileUrl } from '@/utils/fileUrl'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { StatusBadge } from '@/components/status-badge'
import { PublicEligibility } from './public-eligibility'
import { categoryLabel, describeQuestionStatus, questionTypeLabel } from './helpers'

export function QuestionDetailDialog({
  question,
  open,
  onOpenChange
}: {
  question: TutorQuestion | null
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const options = question?.options && typeof question.options === 'object'
    ? Object.entries(question.options)
    : []
  const status = question ? describeQuestionStatus(question) : null
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className='max-h-[85vh] overflow-y-auto sm:max-w-[640px]'>
        <DialogHeader>
          <DialogTitle>题目详情</DialogTitle>
          <DialogDescription className='sr-only'>题目详情</DialogDescription>
        </DialogHeader>
        {question && (
          <div className='flex flex-col gap-3 text-sm'>
            <div className='grid grid-cols-[88px_minmax(0,1fr)] items-start gap-x-3 gap-y-2'>
              <span className='text-muted-foreground'>题型</span>
              <span>{questionTypeLabel(question.type)}</span>
              <span className='text-muted-foreground'>培训分类</span>
              <span>{categoryLabel(question.public_state?.category)}</span>
              <span className='text-muted-foreground'>审核状态</span>
              <span className='flex items-center gap-2'>
                {status && <StatusBadge label={status.label} tone={status.tone} />}
                {question.status === 'draft' && question.reject_reason ? (
                  <span className='text-xs text-muted-foreground'>驳回理由：{question.reject_reason}</span>
                ) : null}
              </span>
              <span className='text-muted-foreground'>公开题库</span>
              <PublicEligibility eligibility={question.public_state?.eligibility} showReasons />
              <span className='text-muted-foreground'>题干</span>
              <span className='whitespace-pre-wrap break-words'>{question.content || '—'}</span>
            </div>
            {options.length > 0 && (
              <div>
                <p className='mb-1 font-medium'>选项</p>
                <div className='flex flex-col gap-1'>
                  {options.map(([key, value]) => (
                    <p key={key}>{key}. {String(value)}</p>
                  ))}
                </div>
              </div>
            )}
            <div className='grid grid-cols-[88px_minmax(0,1fr)] items-start gap-x-3 gap-y-2'>
              <span className='text-muted-foreground'>答案</span>
              <span className='whitespace-pre-wrap break-words'>{question.answer || '—'}</span>
              {question.explanation ? (
                <>
                  <span className='text-muted-foreground'>解析</span>
                  <span className='whitespace-pre-wrap break-words'>{question.explanation}</span>
                </>
              ) : null}
              {question.reference_answer ? (
                <>
                  <span className='text-muted-foreground'>参考答案</span>
                  <span className='whitespace-pre-wrap break-words'>{question.reference_answer}</span>
                </>
              ) : null}
              {question.scoring_criteria ? (
                <>
                  <span className='text-muted-foreground'>评分标准</span>
                  <span className='whitespace-pre-wrap break-words'>{question.scoring_criteria}</span>
                </>
              ) : null}
            </div>
            {question.image_url && (
              <div>
                <p className='mb-1 font-medium'>图片</p>
                <img
                  src={resolveFileUrl(question.image_url)}
                  alt='题目图片'
                  className='max-h-[300px] max-w-full rounded-lg border object-contain'
                />
              </div>
            )}
            {question.status === 'draft' && question.reject_reason ? (
              <Alert variant='destructive'>
                <AlertTitle>该题目已被管理员驳回</AlertTitle>
                <AlertDescription>{question.reject_reason}</AlertDescription>
              </Alert>
            ) : null}
          </div>
        )}
        <DialogFooter>
          <Button variant='outline' onClick={() => onOpenChange(false)}>关闭</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}