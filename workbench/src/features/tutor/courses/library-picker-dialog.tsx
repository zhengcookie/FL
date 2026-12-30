import { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { FileText, Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import { apiErrorMessage } from '@/api/client'
import { tutorFileApi, type FileDTO } from '@/api/tutorfile'
import { formatFileSize } from '@/lib/format'
import { EmptyState, PageError } from '@/components/feedback-states'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { tutorKeys } from './query-keys'

export type LibraryPickerMode = 'attach' | 'swap'

export function LibraryPickerDialog({
  open,
  onOpenChange,
  chapterId,
  mode,
  contentType,
  swapOldId,
  canWrite,
  onDone,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  chapterId: number
  mode: LibraryPickerMode
  contentType: string
  swapOldId: number | null
  canWrite: boolean
  onDone: () => Promise<void> | void
}) {
  const queryClient = useQueryClient()
  const [busyId, setBusyId] = useState<number | null>(null)
  const query = useQuery({
    queryKey: tutorKeys.library(contentType),
    queryFn: () => tutorFileApi.listFiles({ content_type: contentType, attached: false }),
    enabled: open && contentType !== '',
  })
  const files = query.data?.files ?? []

  async function handlePick(file: FileDTO) {
    if (!chapterId || busyId !== null) return
    setBusyId(file.file_id)
    try {
      if (mode === 'swap' && swapOldId != null) {
        await tutorFileApi.swapChapterFile(chapterId, swapOldId, file.file_id)
        toast.success('已换文件，旧文件回到文件库')
      } else {
        await tutorFileApi.attachFile(file.file_id, chapterId)
        toast.success('已挂接到本章节')
      }
      void queryClient.invalidateQueries({ queryKey: tutorKeys.libraryAll })
      onOpenChange(false)
      await onDone()
    } catch (error) {
      toast.error(apiErrorMessage(error, mode === 'swap' ? '换文件失败' : '挂接失败'))
    } finally {
      setBusyId(null)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className='sm:max-w-[640px]'>
        <DialogHeader>
          <DialogTitle>{mode === 'swap' ? '从文件库换文件' : '从文件库挂接'}</DialogTitle>
          <DialogDescription>只列出同类型、未挂接到其他章节的文件库文件。</DialogDescription>
        </DialogHeader>
        {query.isPending ? (
          <p className='py-6 text-center text-sm text-muted-foreground'>加载文件库…</p>
        ) : query.isError ? (
          <PageError
            title='文件库加载失败'
            description='请稍后重试。'
            onRetry={() => void query.refetch()}
            retrying={query.isFetching}
          />
        ) : files.length === 0 ? (
          <EmptyState title='暂无可用文件' description='文件库中没有同类型的未挂接文件' />
        ) : (
          <div className='flex max-h-[60vh] flex-col gap-2 overflow-y-auto'>
            {files.map((file) => (
              <div
                key={file.file_id}
                className='flex items-center gap-2.5 rounded-lg border bg-card px-3 py-2.5'
              >
                <FileText className='size-5 shrink-0 text-muted-foreground' />
                <div className='flex min-w-0 flex-1 flex-col'>
                  <span className='truncate text-sm' title={file.file_name}>
                    {file.file_name}
                  </span>
                  <span className='text-xs text-muted-foreground'>{formatFileSize(file.file_size)}</span>
                </div>
                <Button
                  size='sm'
                  disabled={!canWrite || busyId !== null}
                  onClick={() => void handlePick(file)}
                >
                  {busyId === file.file_id && <Loader2 className='animate-spin' />}
                  {mode === 'swap' ? '换入' : '挂接'}
                </Button>
              </div>
            ))}
          </div>
        )}
        <DialogFooter>
          <Button type='button' variant='outline' onClick={() => onOpenChange(false)}>
            关闭
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
