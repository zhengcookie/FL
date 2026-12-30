import type { Eligibility, PublicState, Reason } from '@/api/generated/course'
import type { Question } from '@/types/question'
import type { StatusTone } from '@/utils/applicationStatus'

/** 题目列表行：UI 模型 Question + 后端随行下发的公开状态。 */
export type TutorQuestion = Question & {
  public_state?: PublicState
}

export const QUESTION_TYPE_LABELS: Record<string, string> = {
  single_choice: '单选题',
  multi_choice: '多选题',
  true_false: '判断题',
  fault_image: '故障识图',
  short_answer: '简答题'
}

export const QUESTION_TYPE_OPTIONS = Object.entries(QUESTION_TYPE_LABELS).map(([value, label]) => ({ value, label }))

export const QUESTION_STATUS_LABELS: Record<string, string> = {
  draft: '草稿',
  pending: '待审核',
  published: '已发布'
}

export const QUESTION_STATUS_OPTIONS = Object.entries(QUESTION_STATUS_LABELS).map(([value, label]) => ({ value, label }))

const QUESTION_STATUS_TONES: Record<string, StatusTone> = {
  draft: 'neutral',
  pending: 'warning',
  published: 'success'
}

export function questionTypeLabel(type: string): string {
  return QUESTION_TYPE_LABELS[type] ?? type
}

/** 审核状态词表单点：草稿带驳回理由时展示「已驳回」。 */
export function describeQuestionStatus(question: { status: string; reject_reason?: string | null }): { label: string; tone: StatusTone } {
  if (question.status === 'draft' && question.reject_reason) return { label: '已驳回', tone: 'danger' }
  return {
    label: QUESTION_STATUS_LABELS[question.status] ?? question.status,
    tone: QUESTION_STATUS_TONES[question.status] ?? 'neutral'
  }
}

export const LEGACY_CATEGORY_LABEL = '未分类/分类失效'

export function categoryLabel(category?: { name: string; status?: number | null } | null): string {
  if (!category) return LEGACY_CATEGORY_LABEL
  return category.status === 0 ? `${category.name}（已停用）` : category.name
}

export function categoryOptions(
  categories: ReadonlyArray<{ id: number; name: string; status?: number | null }>,
  allLabel: string
): { label: string; value: string }[] {
  return [
    { label: allLabel, value: 'all' },
    ...categories
      .filter((category) => (category.status ?? 1) !== 0)
      .map((category) => ({ label: category.name, value: String(category.id) })),
    { label: LEGACY_CATEGORY_LABEL, value: 'legacy' }
  ]
}

const PUBLIC_REASON_LABELS: Record<Reason, string> = {
  manually_hidden: '管理员已关闭公开',
  not_published: '未发布',
  category_missing: '未设置培训分类',
  category_disabled: '培训分类已停用',
  category_unmapped: '培训分类未映射证件',
  credential_missing: '映射证件不存在',
  credential_disabled: '映射证件已停用',
  source_tag_excluded: '来源标签题不计入公开题库'
}

export function publicReasonLabel(reason: Reason): string {
  return PUBLIC_REASON_LABELS[reason] ?? '未知公开阻断原因'
}

export function describePublicEligibility(eligibility?: Eligibility | null): { label: string; tone: StatusTone } {
  if (!eligibility) return { label: '—', tone: 'neutral' }
  if (eligibility.eligible) return { label: '已公开', tone: 'success' }
  return { label: '未公开', tone: 'warning' }
}

const FILE_CATEGORY_LABELS: Record<string, { label: string; tone: StatusTone }> = {
  video: { label: '视频', tone: 'info' },
  document: { label: '文档', tone: 'neutral' },
  ppt: { label: '幻灯片', tone: 'success' },
  image: { label: '图片', tone: 'neutral' }
}

export function describeFileCategory(contentType: string): { label: string; tone: StatusTone } {
  return FILE_CATEGORY_LABELS[contentType] ?? { label: contentType || '未知类型', tone: 'neutral' }
}

export function describeFileAttach(file: { chapter_id?: number | null; chapter_title?: string | null }): { label: string; tone: StatusTone } {
  if (!file.chapter_id) return { label: '未挂接', tone: 'neutral' }
  return { label: `已挂：${file.chapter_title || `章节 #${file.chapter_id}`}`, tone: 'info' }
}