// 管理端概览组内部格式化与角色称谓（时长口径与旧管理端一致，不改共享 lib）。
export function formatDurationCompact(minutes: number): string {
  if (!minutes || minutes <= 0) return '0分钟'
  const hours = Math.floor(minutes / 60)
  const mins = minutes % 60
  if (hours > 0) {
    return mins > 0 ? `${hours}h${mins}m` : `${hours}h`
  }
  return `${mins}m`
}

export function formatDurationCn(minutes: number): string {
  if (!minutes || minutes <= 0) return '0分钟'
  const hours = Math.floor(minutes / 60)
  const mins = minutes % 60
  if (hours > 0) {
    return mins > 0 ? `${hours}小时${mins}分钟` : `${hours}小时`
  }
  return `${mins}分钟`
}

const ROLE_LABELS: Record<string, string> = {
  admin: '管理员',
  tutor: '讲师',
  hrwai_user: '学员',
  recruiter: '企业',
}

export function describeRole(role: string | null | undefined): string {
  return ROLE_LABELS[role ?? ''] ?? '用户'
}