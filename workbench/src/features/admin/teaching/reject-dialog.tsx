import { useState } from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'

export function RejectReasonDialog({
  open,
  onOpenChange,
  title,
  description = '请填写驳回理由，讲师将看到此说明',
  submittingLabel = '确认驳回',
  onConfirm,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  description?: string
  submittingLabel?: string
  onConfirm: (reason: string) => Promise<void>
}) {
  const [reason, setReason] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const [prevOpen, setPrevOpen] = useState(open)
  if (prevOpen !== open) {
    setPrevOpen(open)
    if (open) setReason('')
  }

  async function submit() {
    if (submitting) return
    if (!reason.trim()) {
      toast.warning('请填写驳回理由')
      return
    }
    setSubmitting(true)
    try {
      await onConfirm(reason)
      onOpenChange(false)
    } catch {
      // 调用方已提示错误；保留理由与弹窗，便于修改后重试
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={(next) => { if (!submitting) onOpenChange(next) }}>
      <DialogContent className='sm:max-w-lg'>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        <div className='grid gap-2'>
          <div className='flex items-center justify-between'>
            <Label htmlFor='reject-reason'>驳回理由</Label>
            <span className='text-xs text-muted-foreground'>{reason.length}/500</span>
          </div>
          <Textarea
            id='reject-reason'
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            rows={4}
            maxLength={500}
            placeholder='请填写驳回理由，讲师将看到此说明'
          />
        </div>
        <DialogFooter>
          <Button variant='outline' onClick={() => onOpenChange(false)} disabled={submitting}>
            取消
          </Button>
          <Button variant='destructive' onClick={() => void submit()} disabled={submitting}>
            {submitting ? '提交中…' : submittingLabel}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}