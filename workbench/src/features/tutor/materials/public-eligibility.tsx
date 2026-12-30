import type { Eligibility } from '@/api/generated/course'
import { StatusBadge } from '@/components/status-badge'
import { describePublicEligibility, publicReasonLabel } from './helpers'

export function PublicEligibility({
  eligibility,
  showReasons = true
}: {
  eligibility?: Eligibility | null
  showReasons?: boolean
}) {
  if (!eligibility) return <span className='text-xs text-muted-foreground'>—</span>
  const summary = describePublicEligibility(eligibility)
  const reasons = eligibility.reasons ?? []
  return (
    <div className='flex flex-wrap items-center gap-x-2 gap-y-1'>
      <StatusBadge label={summary.label} tone={summary.tone} />
      {showReasons && reasons.length > 0 && (
        <span className='text-xs text-muted-foreground'>
          {reasons.map((reason, index) => (
            <span key={reason}>
              {publicReasonLabel(reason)}
              {index < reasons.length - 1 ? '；' : ''}
            </span>
          ))}
        </span>
      )}
    </div>
  )
}