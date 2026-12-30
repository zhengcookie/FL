import type { StatusTone } from '@/utils/applicationStatus'
import { Badge } from '@/components/ui/badge'

const VARIANT: Record<StatusTone, 'success' | 'info' | 'warning' | 'destructive' | 'secondary'> = {
  success: 'success',
  info: 'info',
  warning: 'warning',
  danger: 'destructive',
  neutral: 'secondary',
}

export function StatusBadge({ label, tone = 'neutral' }: { label: string; tone?: StatusTone }) {
  return <Badge variant={VARIANT[tone]}>{label}</Badge>
}
