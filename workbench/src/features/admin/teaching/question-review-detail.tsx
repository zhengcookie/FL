import type { PublicState } from '@/api/generated/course'
import type { Question } from '@/types/question'
import { resolveFileUrl } from '@/utils/fileUrl'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Switch } from '@/components/ui/switch'
import { PublicEligibility, describeQuestionStatus, typeMap } from './shared'

export type ReviewQuestion = Question & {
  public_state?: PublicState
}

function optionEntries(options: unknown): [string, string][] {
  if (!options || typeof options !== 'object' || Array.isArray(options)) return []
  return Object.entries(options as Record<string, unknown>).map(([key, value]) => [
    key,
    typeof value === 'string' ? value : String(value ?? ''),
  ])
}

function categoryLabel(question: ReviewQuestion) {
  const category = question.public_state?.category
  if (!category) return '未分类'
  return category.status === 0 ? `${category.name}（停用）` : category.name
}

export function QuestionDetailDialog({
  open,
  onOpenChange,
  question,
  updatingVisibility,
  onVisibilityChange,
  onPublish,
  onReject,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  question: ReviewQuestion | null
  updatingVisibility: boolean
  onVisibilityChange: (question: ReviewQuestion, visible: boolean) => void
  onPublish: (question: ReviewQuestion) => void
  onReject: (question: ReviewQuestion) => void
}) {
  const status = question ? describeQuestionStatus(question.status) : null
  const options = optionEntries(question?.options)
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className='max-h-[90vh] overflow-y-auto sm:max-w-2xl'>
        <DialogHeader>
          <DialogTitle>题目详情</DialogTitle>
          <DialogDescription>查看题干、答案、解析与公开资格。</DialogDescription>
        </DialogHeader>
        {question && (
          <div className='space-y-3 text-sm'>
            <p>
              <span className='text-muted-foreground'>题型：</span>
              {typeMap[question.type] ?? question.type}
            </p>
            <p>
              <span className='text-muted-foreground'>题干：</span>
              {question.content}
            </p>
            <p>
              <span className='text-muted-foreground'>分类：</span>
              {categoryLabel(question)}
            </p>
            <p className='flex items-center gap-2'>
              <span className='text-muted-foreground'>审核状态：</span>
              {status && <span>{status.label}</span>}
            </p>
            <div>
              <span className='text-muted-foreground'>公开资格：</span>
              <PublicEligibility eligibility={question.public_state?.eligibility} />
            </div>
            {question.public_state && (
              <div className='flex flex-wrap items-center gap-2'>
                <Switch
                  checked={question.public_state.public_visibility}
                  disabled={updatingVisibility}
                  aria-label='允许公开题目'
                  onCheckedChange={(checked) => onVisibilityChange(question, checked)}
                />
                <span>允许公开</span>
              </div>
            )}
            {options.length > 0 && (
              <div>
                <p className='text-muted-foreground'>选项：</p>
                {options.map(([key, value]) => (
                  <p key={key}>{key}. {value}</p>
                ))}
              </div>
            )}
            <p>
              <span className='text-muted-foreground'>答案：</span>
              {question.answer || '—'}
            </p>
            {question.explanation && (
              <p>
                <span className='text-muted-foreground'>解析：</span>
                {question.explanation}
              </p>
            )}
            {question.reference_answer && (
              <p>
                <span className='text-muted-foreground'>参考答案：</span>
                {question.reference_answer}
              </p>
            )}
            {question.scoring_criteria && (
              <p>
                <span className='text-muted-foreground'>评分标准：</span>
                {question.scoring_criteria}
              </p>
            )}
            {question.image_url && (
              <div className='space-y-2'>
                <p className='text-muted-foreground'>图片：</p>
                <img
                  src={resolveFileUrl(question.image_url)}
                  alt='题目图片'
                  className='max-h-[300px] max-w-full rounded-md'
                />
              </div>
            )}
            {question.status === 'draft' && question.reject_reason && (
              <Alert variant='destructive'>
                <AlertTitle>该题目已被驳回</AlertTitle>
                <AlertDescription>{question.reject_reason}</AlertDescription>
              </Alert>
            )}
          </div>
        )}
        <DialogFooter>
          <Button type='button' variant='outline' onClick={() => onOpenChange(false)}>
            关闭
          </Button>
          {question?.status === 'pending' && (
            <>
              <Button type='button' variant='destructive' onClick={() => onReject(question)}>
                驳回
              </Button>
              <Button type='button' onClick={() => onPublish(question)}>
                发布
              </Button>
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}