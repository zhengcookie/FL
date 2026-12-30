import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { FileText, FolderOpen, Trash2, Upload } from 'lucide-react'
import { toast } from 'sonner'
import { apiErrorMessage } from '@/api/client'
import { tutorApi, type ChapterFileDTO } from '@/api/tutor'
import { tutorFileApi } from '@/api/tutorfile'
import { cn } from '@/lib/utils'
import { formatFileSize } from '@/lib/format'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { EmptyState } from '@/components/feedback-states'
import { FilePreview } from '@/components/file-preview'
import { Button } from '@/components/ui/button'
import { tutorKeys } from './query-keys'
import { fileKey } from './use-chapter-editing'

export function ChapterMediaPanel({
  chapterId,
  type,
  label,
  files,
  selectedFile,
  selectedFileKey,
  canWrite,
  onSelectFile,
  onRefreshFiles,
  onOpenUpload,
  onOpenLibrary,
}: {
  chapterId: number
  type: string
  label: string
  files: ChapterFileDTO[]
  selectedFile: ChapterFileDTO | null
  selectedFileKey: string | null
  canWrite: boolean
  onSelectFile: (file: ChapterFileDTO) => void
  onRefreshFiles: () => Promise<void>
  onOpenUpload: (type: string) => void
  onOpenLibrary: (type: string, swapOld?: ChapterFileDTO) => void
}) {
  const queryClient = useQueryClient()
  const [pendingDelete, setPendingDelete] = useState<ChapterFileDTO | null>(null)
  const [pendingDetach, setPendingDetach] = useState<ChapterFileDTO | null>(null)
  const [busy, setBusy] = useState(false)

  async function handleDelete() {
    const file = pendingDelete
    if (!file || busy) return
    setBusy(true)
    try {
      await tutorApi.deleteFile(file.file_id)
      toast.success('文件删除成功')
      await onRefreshFiles()
    } catch (error) {
      toast.error(apiErrorMessage(error, '文件删除失败'))
    } finally {
      setBusy(false)
      setPendingDelete(null)
    }
  }

  async function handleDetach() {
    const file = pendingDetach
    if (!file || busy) return
    setBusy(true)
    try {
      await tutorFileApi.detachFile(file.file_id)
      toast.success('已取消挂接，文件回到文件库')
      void queryClient.invalidateQueries({ queryKey: tutorKeys.libraryAll })
      await onRefreshFiles()
    } catch (error) {
      toast.error(apiErrorMessage(error, '取消挂接失败'))
    } finally {
      setBusy(false)
      setPendingDetach(null)
    }
  }

  return (
    <div className='flex flex-col gap-5'>
      <section className='rounded-lg border bg-muted/20 p-4'>
        <div className='mb-3 flex flex-wrap items-center justify-between gap-2'>
          <h3 className='text-sm font-semibold'>已上传文件（{files.length}）</h3>
          <div className='flex items-center gap-2'>
            <Button size='sm' variant='outline' disabled={!canWrite} onClick={() => onOpenLibrary(type)}>
              <FolderOpen /> 从文件库挂接
            </Button>
            <Button size='sm' disabled={!canWrite} onClick={() => onOpenUpload(type)}>
              <Upload /> 上传{label}
            </Button>
          </div>
        </div>
        {files.length === 0 ? (
          <EmptyState title={`暂无${label}文件`} />
        ) : (
          <div className='flex flex-col gap-2'>
            {files.map((file) => {
              const key = fileKey(file)
              const selected = selectedFileKey === key
              return (
                <div
                  key={key}
                  role='button'
                  tabIndex={0}
                  onClick={() => onSelectFile(file)}
                  onKeyDown={(event) => {
                    if (event.target !== event.currentTarget) return
                    if (event.key === 'Enter' || event.key === ' ') {
                      event.preventDefault()
                      onSelectFile(file)
                    }
                  }}
                  className={cn(
                    'flex cursor-pointer items-center gap-2.5 rounded-lg border bg-card px-3 py-2.5 transition-colors hover:border-primary',
                    selected && 'border-primary bg-primary/5'
                  )}
                >
                  <FileText className='size-[18px] shrink-0 text-muted-foreground' />
                  <div className='flex min-w-0 flex-1 flex-col gap-0.5'>
                    <span className='truncate text-sm' title={file.file_name}>
                      {file.file_name}
                    </span>
                    {file.file_size ? (
                      <span className='text-xs text-muted-foreground'>{formatFileSize(file.file_size)}</span>
                    ) : null}
                  </div>
                  {file.source === 'tutor_file' ? (
                    <>
                      <Button
                        variant='ghost'
                        size='sm'
                        disabled={!canWrite}
                        aria-label='换文件'
                        onClick={(event) => {
                          event.stopPropagation()
                          onOpenLibrary(type, file)
                        }}
                      >
                        换文件
                      </Button>
                      <Button
                        variant='ghost'
                        size='sm'
                        className='text-destructive'
                        disabled={!canWrite}
                        aria-label='取消挂接'
                        onClick={(event) => {
                          event.stopPropagation()
                          setPendingDetach(file)
                        }}
                      >
                        解挂
                      </Button>
                    </>
                  ) : (
                    <Button
                      variant='ghost'
                      size='sm'
                      className='text-destructive'
                      disabled={!canWrite}
                      aria-label='删除文件'
                      title='删除文件'
                      onClick={(event) => {
                        event.stopPropagation()
                        setPendingDelete(file)
                      }}
                    >
                      <Trash2 />
                    </Button>
                  )}
                </div>
              )
            })}
          </div>
        )}
      </section>

      {selectedFile && (
        <section className='rounded-lg border bg-card p-4'>
          <h3 className='mb-3 text-sm font-semibold'>预览：{selectedFile.file_name}</h3>
          <div className='min-h-[200px]'>
            <FilePreview
              url={selectedFile.file_url || ''}
              fileName={selectedFile.file_name}
              contentType={selectedFile.content_type || type}
              chapterId={chapterId}
            />
          </div>
        </section>
      )}

      <ConfirmDialog
        open={pendingDelete !== null}
        onOpenChange={(open) => {
          if (!open) setPendingDelete(null)
        }}
        title='确认删除'
        desc={pendingDelete ? `确定要删除文件"${pendingDelete.file_name}"吗？` : ''}
        confirmText='确定'
        cancelBtnText='取消'
        destructive
        isLoading={busy}
        handleConfirm={() => void handleDelete()}
      />
      <ConfirmDialog
        open={pendingDetach !== null}
        onOpenChange={(open) => {
          if (!open) setPendingDetach(null)
        }}
        title='取消挂接'
        desc={pendingDetach ? `取消挂接「${pendingDetach.file_name}」？文件将回到文件库未挂状态。` : ''}
        confirmText='取消挂接'
        cancelBtnText='取消'
        destructive
        isLoading={busy}
        handleConfirm={() => void handleDetach()}
      />
    </div>
  )
}
