import type { StatusTone } from '@/utils/applicationStatus'

/** 投稿举报理由码 → 展示文案（与旧贡献页一致）。 */
export const REPORT_REASON_LABEL: Record<string, string> = {
  piracy: '盗版',
  content_error: '内容错误',
  violation: '违规',
  stale: '已失效',
}

const FEEDBACK_STATUS_DESCRIPTOR: Record<string, { label: string; tone: StatusTone }> = {
  pending: { label: '待处理', tone: 'warning' },
  handled: { label: '已处理', tone: 'success' },
}

/** 反馈状态两态：未知值回落原文 + neutral。 */
export function describeFeedbackStatus(status: string): { label: string; tone: StatusTone } {
  return FEEDBACK_STATUS_DESCRIPTOR[status] ?? { label: String(status), tone: 'neutral' }
}

/** 求值失败时返回的中性状态（不伪造业务状态）。 */
export function describeContributionStatus(status: string): { label: string; tone: StatusTone } {
  switch (status) {
    case 'pending':
      return { label: '待审核', tone: 'warning' }
    case 'approved':
      return { label: '已通过', tone: 'success' }
    case 'rejected':
      return { label: '已驳回', tone: 'danger' }
    case 'withdrawn':
      return { label: '已撤回', tone: 'neutral' }
    case 'archived':
      return { label: '已下架', tone: 'danger' }
    default:
      return { label: status, tone: 'neutral' }
  }
}
