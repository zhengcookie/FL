import type { Eligibility, Reason } from '@/api/generated/course'
import { StatusBadge } from '@/components/status-badge'
import type { StatusTone } from '@/utils/applicationStatus'
import type { QuestionType } from '@/types/question'

export const LEGACY_CATEGORY_LABEL = '未分类/分类失效'

export interface CategoryLike {
  id: number
  name: string
  status?: number | null
}

export interface SelectOption {
  label: string
  value: string
}

export function trainingCategoryOptions(
  categories: ReadonlyArray<CategoryLike>,
  allLabel: string
): SelectOption[] {
  return [
    { label: allLabel, value: 'all' },
    ...categories
      .filter((category) => (category.status ?? 1) !== 0)
      .map((category) => ({ label: category.name, value: String(category.id) })),
    { label: LEGACY_CATEGORY_LABEL, value: 'legacy' },
  ]
}

const REASON_WORDS: Record<Reason, { label: string; tone: StatusTone }> = {
  manually_hidden: { label: '管理员已关闭公开', tone: 'info' },
  not_published: { label: '未发布', tone: 'info' },
  category_missing: { label: '未设置培训分类', tone: 'danger' },
  category_disabled: { label: '培训分类已停用', tone: 'warning' },
  category_unmapped: { label: '培训分类未映射证件', tone: 'warning' },
  credential_missing: { label: '映射证件不存在', tone: 'danger' },
  credential_disabled: { label: '映射证件已停用', tone: 'warning' },
  source_tag_excluded: { label: '来源标签题不计入公开题库', tone: 'info' },
}

export function describePublicReason(reason: Reason) {
  return REASON_WORDS[reason] ?? { label: '未知公开阻断原因', tone: 'neutral' as StatusTone }
}

export function describePublicEligibility(eligibility?: Eligibility): { label: string; tone: StatusTone } {
  if (!eligibility) return { label: '—', tone: 'neutral' }
  if (eligibility.eligible) return { label: '已公开', tone: 'success' }
  return { label: '未公开', tone: 'warning' }
}

export function PublicEligibility({
  eligibility,
  showReasons = true,
  reasonLimit,
}: {
  eligibility?: Eligibility
  showReasons?: boolean
  reasonLimit?: number
}) {
  if (!eligibility) return <span className='text-xs text-muted-foreground'>—</span>
  const summary = describePublicEligibility(eligibility)
  const reasons = (eligibility.reasons ?? []).slice(0, reasonLimit ?? eligibility.reasons.length)
  return (
    <div className='flex flex-wrap items-center gap-x-2 gap-y-1'>
      <StatusBadge label={summary.label} tone={summary.tone} />
      {showReasons &&
        reasons.map((reason, index) => {
          const described = describePublicReason(reason)
          return (
            <span key={reason} className='text-xs text-muted-foreground'>
              {described.label}
              {index < reasons.length - 1 ? '；' : ''}
            </span>
          )
        })}
    </div>
  )
}

export const typeMap: Record<QuestionType, string> = {
  single_choice: '单选题',
  multi_choice: '多选题',
  true_false: '判断题',
  fault_image: '故障识图',
  short_answer: '简答题',
}

export const questionTypeOptions: SelectOption[] = Object.entries(typeMap).map(([value, label]) => ({
  value,
  label,
}))

export const questionStatusMap: Record<string, string> = {
  draft: '草稿',
  pending: '待审核',
  published: '已发布',
}

export const questionStatusOptions: SelectOption[] = Object.entries(questionStatusMap).map(([value, label]) => ({
  value,
  label,
}))

export const questionStatusTone: Record<string, StatusTone> = {
  draft: 'neutral',
  pending: 'warning',
  published: 'success',
}

export function describeQuestionStatus(status: string) {
  return {
    label: questionStatusMap[status] ?? status,
    tone: questionStatusTone[status] ?? ('neutral' as StatusTone),
  }
}

export function describeFileCategory(contentType: string) {
  switch (contentType) {
    case 'video':
      return { label: '视频', tone: 'info' as StatusTone }
    case 'document':
      return { label: '文档', tone: 'info' as StatusTone }
    case 'ppt':
      return { label: '幻灯片', tone: 'success' as StatusTone }
    case 'image':
      return { label: '图片', tone: 'neutral' as StatusTone }
    default:
      return { label: contentType || '未知类型', tone: 'neutral' as StatusTone }
  }
}

export function describeFileSource(source?: string) {
  switch (source) {
    case undefined:
    case '':
    case 'chapter_file':
      return { label: '章节附件', tone: 'neutral' as StatusTone }
    case 'tutor_file':
      return { label: '文件库挂接', tone: 'info' as StatusTone }
    case 'legacy':
      return { label: '历史附件', tone: 'neutral' as StatusTone }
    default:
      return { label: source, tone: 'neutral' as StatusTone }
  }
}