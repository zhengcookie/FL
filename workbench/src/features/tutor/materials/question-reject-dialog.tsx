import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { Label } from '@/components/ui/label'

export function QuestionRejectDialog({
  open,
  submitting,
  onCancel,
  onSubmit
}: {
  open: boolean
  submitting: boolean
  onCancel: () => void
  onSubmit: (reason: string) => void
}) {
  const [reason, setReason] = useState('')

  useEffect(() => {
    if (open) setReason('')
  }, [open])

  function submit() {
    if (submitting) return
    if (!reason.trim()) {
      toast.warning('请填写驳回理由')
      return
    }
    onSubmit(reason)
  }

  return (
    <Dialog open={open} onOpenChange={(next) => { if (!next && !submitting) onCancel() }}>
      <DialogContent className='sm:max-w-[500px]'>
        <DialogHeader>
          <DialogTitle>填写驳回理由</DialogTitle>
          <DialogDescription>讲师将看到此说明。</DialogDescription>
        </DialogHeader>
        <div className='flex flex-col gap-2'>
          <Label htmlFor='tutor-question-reject-reason'>驳回理由 <span className='text-destructive'>*</span></Label>
          <Textarea
            id='tutor-question-reject-reason'
            value={reason}
            onChange={(event) => setReason(event.target.value.slice(0, 500))}
            rows={4}
            maxLength={500}
            placeholder='请填写驳回理由，讲师将看到此说明'
          />
          <span className='text-xs text-muted-foreground'>{reason.length}/500</span>
        </div>
        <DialogFooter>
          <Button variant='outline' disabled={submitting} onClick={onCancel}>取消</Button>
          <Button variant='destructive' disabled={submitting} onClick={submit}>{submitting ? '提交中…' : '确认驳回'}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}