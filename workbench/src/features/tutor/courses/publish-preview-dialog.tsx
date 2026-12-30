import { MarkdownContent } from '@/components/markdown-content'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'

export function PublishPreviewDialog({
  open,
  onOpenChange,
  content,
  title = '发布端预览',
  subtitle = '',
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  content: string
  title?: string
  subtitle?: string
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className='sm:max-w-[800px]'>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{subtitle}</DialogDescription>
        </DialogHeader>
        <div className='max-h-[65vh] overflow-auto rounded-lg border bg-card p-4'>
          <MarkdownContent content={content} variant='publish' />
        </div>
        <DialogFooter>
          <Button variant='outline' onClick={() => onOpenChange(false)}>
            关闭
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
