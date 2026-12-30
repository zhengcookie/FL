import { apiErrorMessage, apiErrorStatus } from '@/api/client'
import type { JobApplication } from '@/api/job'

/** 漂移提示：投递那一刻的简历更新时间 < 当前简历更新时间。 */
export function isResumeUpdated(
  item: Pick<JobApplication, 'resume_updated_at_snapshot' | 'student_resume_updated_at'>,
): boolean {
  if (!item.resume_updated_at_snapshot || !item.student_resume_updated_at) return false
  return item.student_resume_updated_at > item.resume_updated_at_snapshot
}

/** 「无有效授权」= 未授权或学员已撤回，不算页面故障。 */
export function isNoContactGrant(error: unknown): boolean {
  if (apiErrorStatus(error) === 403) return true
  return apiErrorMessage(error, '').includes('无有效授权')
}
