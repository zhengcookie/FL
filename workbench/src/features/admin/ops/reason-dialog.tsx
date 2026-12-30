import { useEffect, useState } from 'react'
import { Loader2 } from 'lucide-react'
import { apiErrorMessage } from '@/api/client'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'

/** 必须填写原因的审核操作（驳回投稿等）。 */
export function ReasonDialog({
  open,
  onOpenChange,
  title,
  description,
  placeholder = '请填写原因',
  confirmText = '驳回',
  requiredMessage = '原因必填',
  onConfirm,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  description: string
  placeholder?: string
  confirmText?: string
  requiredMessage?: string
  onConfirm: (reason: string) => Promise<void>
}) {
  const [reason, setReason] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    if (open) {
      setReason('')
      setError(null)
    }
  }, [open])

  async function submit() {
    const trimmed = reason.trim()
    if (!trimmed) {
      setError(requiredMessage)
      return
    }
    setSubmitting(true)
    setError(null)
    try {
      await onConfirm(trimmed)
    } catch (caught) {
      setError(apiErrorMessage(caught, '操作失败'))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={(next) => { if (!submitting) onOpenChange(next) }}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        <div className='space-y-2'>
          <Label htmlFor='admin-ops-reason'>原因</Label>
          <Textarea
            id='admin-ops-reason'
            rows={4}
            maxLength={500}
            value={reason}
            placeholder={placeholder}
            disabled={submitting}
            aria-invalid={Boolean(error)}
            onChange={(event) => {
              setReason(event.target.value)
              if (error) setError(null)
            }}
          />
          {error && <p className='text-sm text-destructive' role='alert'>{error}</p>}
        </div>
        <DialogFooter>
          <Button variant='outline' onClick={() => onOpenChange(false)} disabled={submitting}>取消</Button>
          <Button variant='destructive' onClick={() => void submit()} disabled={submitting}>
            {submitting && <Loader2 className='animate-spin' />}
            {confirmText}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
