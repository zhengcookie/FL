import { Download, FileText } from 'lucide-react'
import type { ContributionItem } from '@/api/contribution'
import { formatDateTime, formatFileSize } from '@/lib/format'
import { resolveFileUrl } from '@/utils/fileUrl'
import { FilePreview } from '@/components/file-preview'
import { StatusBadge } from '@/components/status-badge'
import { Button } from '@/components/ui/button'
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { describeContributionStatus } from './ops-utils'

/** 投稿详情：文件预览/下载与审核入口（数据来自待审核队列行）。 */
export function ContributionDetailSheet({
  item,
  open,
  onOpenChange,
  onApprove,
  onReject,
}: {
  item: ContributionItem | null
  open: boolean
  onOpenChange: (open: boolean) => void
  onApprove: (item: ContributionItem) => void
  onReject: (item: ContributionItem) => void
}) {
  const files = item?.files ?? []
  const status = item ? describeContributionStatus(item.status) : null

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side='right' className='w-full gap-0 overflow-hidden sm:max-w-2xl'>
        <SheetHeader className='border-b'>
          <SheetTitle>{item?.title ?? '投稿详情'}</SheetTitle>
          <SheetDescription>
            {item ? `#${item.id} · ${formatDateTime(item.created_at)}` : ''}
          </SheetDescription>
        </SheetHeader>
        {item && (
          <div className='flex-1 space-y-4 overflow-y-auto p-4'>
            <div className='flex flex-wrap items-center gap-x-6 gap-y-2 text-sm'>
              <span><span className='text-muted-foreground'>作者：</span>{item.author?.anonymous ? '匿名' : item.author?.username || '—'}</span>
              {status && <span className='flex items-center gap-1.5'><span className='text-muted-foreground'>状态：</span><StatusBadge label={status.label} tone={status.tone} /></span>}
              <span><span className='text-muted-foreground'>下载：</span>{item.downloads_count}</span>
            </div>
            {item.reject_reason && (
              <div className='rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive'>
                驳回原因：{item.reject_reason}
              </div>
            )}
            <div className='space-y-1'>
              <h3 className='text-sm font-medium'>简介</h3>
              <p className='whitespace-pre-wrap break-words text-sm text-muted-foreground'>{item.intro || '—'}</p>
            </div>
            <div className='space-y-2'>
              <h3 className='text-sm font-medium'>文件（{files.length}）</h3>
              {files.length === 0 ? (
                <p className='text-sm text-muted-foreground'>暂无文件</p>
              ) : (
                files.map((file, index) => (
                  <div key={`${file.file_url}-${index}`} className='space-y-3 rounded-lg border p-3'>
                    <div className='flex flex-wrap items-center justify-between gap-2'>
                      <div className='flex min-w-0 items-center gap-2'>
                        <FileText className='size-4 shrink-0 text-muted-foreground' />
                        <div className='min-w-0'>
                          <p className='truncate text-sm font-medium'>{file.file_name}</p>
                          <p className='text-xs text-muted-foreground'>{formatFileSize(file.file_size)}</p>
                        </div>
                      </div>
                      <Button variant='outline' size='sm' asChild>
                        <a href={resolveFileUrl(file.file_url)} target='_blank' rel='noreferrer' download={file.file_name || undefined}>
                          <Download data-icon='inline-start' />下载
                        </a>
                      </Button>
                    </div>
                    <FilePreview url={file.file_url} fileName={file.file_name} contentType={file.content_type} />
                  </div>
                ))
              )}
            </div>
          </div>
        )}
        {item && item.status === 'pending' && (
          <SheetFooter className='flex-row justify-end gap-2 border-t'>
            <Button variant='destructive' onClick={() => onReject(item)}>驳回</Button>
            <Button onClick={() => onApprove(item)}>通过</Button>
          </SheetFooter>
        )}
      </SheetContent>
    </Sheet>
  )
}
