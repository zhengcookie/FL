import type { Eligibility, Reason } from '@/api/generated/tutor'
import type { StatusTone } from '@/utils/applicationStatus'
import { StatusBadge } from '@/components/status-badge'

export const LEGACY_CATEGORY_LABEL = '未分类/分类失效'

const COURSE_TYPE_NAMES: Record<string, string> = {
  video: '视频课程',
  illustrated: '图文课程',
}

export function courseTypeName(courseType: string): string {
  return COURSE_TYPE_NAMES[courseType] || '其他课程'
}

export function categoryLabel(category?: { name: string; status?: number | null } | null): string {
  if (!category) return LEGACY_CATEGORY_LABEL
  return category.status === 0 ? category.name + '（已停用）' : category.name
}

const LEVEL_TONE: Record<string, StatusTone> = {
  入门: 'success',
  进阶: 'info',
  专项: 'warning',
  认证: 'danger',
}

export function levelTone(name: string): StatusTone {
  return LEVEL_TONE[name] ?? 'neutral'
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

export function describePublicReason(reason: Reason): { label: string; tone: StatusTone } {
  return REASON_WORDS[reason] ?? { label: '未知公开阻断原因', tone: 'neutral' }
}

export function describePublicEligibility(eligibility?: Eligibility): { label: string; tone: StatusTone } {
  if (!eligibility) return { label: '—', tone: 'neutral' }
  if (eligibility.eligible) return { label: '已公开', tone: 'success' }
  return { label: '未公开', tone: 'warning' }
}

export function PublicEligibility({
  eligibility,
  showReasons = true,
}: {
  eligibility?: Eligibility
  showReasons?: boolean
}) {
  if (!eligibility) return <span className='text-xs text-muted-foreground'>—</span>
  const summary = describePublicEligibility(eligibility)
  return (
    <div className='flex flex-wrap items-center gap-x-2 gap-y-1'>
      <StatusBadge label={summary.label} tone={summary.tone} />
      {showReasons &&
        eligibility.reasons.map((reason, index) => (
          <span key={reason} className='text-xs text-muted-foreground'>
            {describePublicReason(reason).label}
            {index < eligibility.reasons.length - 1 ? '；' : ''}
          </span>
        ))}
    </div>
  )
}

export function coursePublicEligibility(course: {
  public_state?: { eligibility?: Eligibility }
  public_eligibility?: Eligibility
}): Eligibility | undefined {
  return course.public_state?.eligibility ?? course.public_eligibility
}

export const CONTENT_TYPE_ORDER = ['video', 'document', 'ppt'] as const
export type ChapterMediaType = (typeof CONTENT_TYPE_ORDER)[number]

export const CONTENT_TYPE_CONFIG: Record<string, { label: string; tone: StatusTone }> = {
  text: { label: '图文', tone: 'neutral' },
  document: { label: '文档', tone: 'info' },
  ppt: { label: 'PPT', tone: 'warning' },
  video: { label: '视频', tone: 'info' },
  image: { label: '图片', tone: 'success' },
}

export const MEDIA_TYPE_LABELS: Record<string, string> = {
  video: '视频',
  document: '文档',
  ppt: 'PPT',
}

export function contentTypeLabel(contentType?: string | null): string {
  if (!contentType) return '未设置'
  return CONTENT_TYPE_CONFIG[contentType]?.label || contentType
}

export function contentTypeTone(contentType?: string | null): StatusTone {
  if (!contentType) return 'neutral'
  return CONTENT_TYPE_CONFIG[contentType]?.tone ?? 'neutral'
}

export function reviewDescriptorOf(status?: string | null): { label: string; tone: StatusTone } | null {
  switch (status) {
    case 'draft':
      return { label: '草稿', tone: 'warning' }
    case 'pending':
      return { label: '审核中', tone: 'info' }
    case 'published':
      return { label: '已发布', tone: 'success' }
    default:
      return null
  }
}

export function readNumberParam(params: unknown, key: string): number {
  if (!params || typeof params !== 'object') return 0
  const value = (params as Record<string, unknown>)[key]
  const parsed = typeof value === 'number' ? value : Number(value)
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 0
}
