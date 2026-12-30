import { useRef, useState } from 'react'
import { Check, FileText, Loader2, RotateCw, Trash2, Upload, Video, X } from 'lucide-react'
import { toast } from 'sonner'
import { apiErrorMessage } from '@/api/client'
import { tutorApi } from '@/api/tutor'
import { cn } from '@/lib/utils'
import { formatFileSize } from '@/lib/format'
import { StatusBadge } from '@/components/status-badge'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'

type UploadStatus = 'pending' | 'uploading' | 'success' | 'error'

interface UploadItem {
  uid: number
  raw: File
  name: string
  size: number
  ext: string
  category: string
  status: UploadStatus
  percentage: number
  errorMsg: string
}

export interface UploadAllResult {
  total: number
  success: number
  failed: number
}

const FILTER_OPTIONS = [
  { label: '全部', value: 'all', accept: '.pdf,.ppt,.pptx,.mp4,.webm' },
  { label: '文档', value: 'document', accept: '.pdf' },
  { label: 'PPT', value: 'ppt', accept: '.ppt,.pptx' },
  { label: '视频', value: 'video', accept: '.mp4,.webm' },
]

const TYPE_CATEGORY_MAP: Record<string, string> = {
  pdf: 'document',
  ppt: 'ppt',
  pptx: 'ppt',
  mp4: 'video',
  webm: 'video',
}

const MAX_SIZE_MAP: Record<string, number> = {
  video: 200 * 1024 * 1024,
  document: 50 * 1024 * 1024,
  ppt: 50 * 1024 * 1024,
}

const MAX_SIZE_MB_MAP: Record<string, number> = { video: 200, document: 50, ppt: 50 }

const CATEGORY_LABELS: Record<string, string> = { document: '文档', ppt: 'PPT', video: '视频' }

const CATEGORY_TONES: Record<string, 'info' | 'warning' | 'danger'> = {
  document: 'info',
  ppt: 'warning',
  video: 'danger',
}

function normalizeFilter(value: string): string {
  return FILTER_OPTIONS.some((option) => option.value === value) ? value : 'all'
}

function FileUploadPanel({
  chapterId,
  initialFilter,
  onUploadAll,
}: {
  chapterId: number
  initialFilter: string
  onUploadAll: (result: UploadAllResult) => void
}) {
  const [activeFilter, setActiveFilter] = useState(() => normalizeFilter(initialFilter || 'all'))
  const [files, setFiles] = useState<UploadItem[]>([])
  const filesRef = useRef<UploadItem[]>([])
  const [isDragover, setIsDragover] = useState(false)
  const [isUploading, setIsUploading] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)
  const uidRef = useRef(0)

  function applyFiles(updater: (previous: UploadItem[]) => UploadItem[]) {
    const next = updater(filesRef.current)
    filesRef.current = next
    setFiles(next)
  }

  const currentAccept =
    FILTER_OPTIONS.find((option) => option.value === activeFilter)?.accept ?? FILTER_OPTIONS[0].accept
  const successCount = files.filter((file) => file.status === 'success').length

  function addFiles(selected: File[]) {
    for (const file of selected) {
      const ext = (file.name.split('.').pop() ?? '').toLowerCase()
      const category = TYPE_CATEGORY_MAP[ext]
      if (!category) {
        toast.error(`不支持的文件格式: ${file.name}`)
        continue
      }
      const maxSize = MAX_SIZE_MAP[category] ?? 50 * 1024 * 1024
      if (file.size > maxSize) {
        const maxMB = MAX_SIZE_MB_MAP[category] ?? 50
        toast.error(`文件"${file.name}"大小超出限制，最大允许${maxMB}MB`)
        continue
      }
      const item: UploadItem = {
        uid: ++uidRef.current,
        raw: file,
        name: file.name,
        size: file.size,
        ext,
        category,
        status: 'pending',
        percentage: 0,
        errorMsg: '',
      }
      applyFiles((previous) => [...previous, item])
    }
  }

  function handleSelect(event: React.ChangeEvent<HTMLInputElement>) {
    const selected = Array.from(event.target.files ?? [])
    if (selected.length > 0) addFiles(selected)
    if (inputRef.current) inputRef.current.value = ''
  }

  function handleDrop(event: React.DragEvent<HTMLDivElement>) {
    event.preventDefault()
    setIsDragover(false)
    const dropped = Array.from(event.dataTransfer?.files ?? [])
    if (dropped.length > 0) addFiles(dropped)
  }

  async function uploadSingle(item: UploadItem): Promise<boolean> {
    applyFiles((previous) =>
      previous.map((file) =>
        file.uid === item.uid ? { ...file, status: 'uploading', percentage: 0, errorMsg: '' } : file
      )
    )
    const formData = new FormData()
    formData.append('file', item.raw)
    try {
      await tutorApi.uploadChapterFile(chapterId, formData, (progressEvent) => {
        if (progressEvent.total) {
          const percentage = Math.round((progressEvent.loaded * 100) / progressEvent.total)
          applyFiles((previous) =>
            previous.map((file) =>
              file.uid === item.uid && file.status === 'uploading' ? { ...file, percentage } : file
            )
          )
        }
      })
      applyFiles((previous) =>
        previous.map((file) =>
          file.uid === item.uid ? { ...file, status: 'success', percentage: 100 } : file
        )
      )
      return true
    } catch (error) {
      const message = apiErrorMessage(error, '上传失败')
      applyFiles((previous) =>
        previous.map((file) =>
          file.uid === item.uid ? { ...file, status: 'error', errorMsg: message } : file
        )
      )
      return false
    }
  }

  function emitResultIfDone() {
    const list = filesRef.current
    if (list.length === 0) return
    if (!list.every((file) => file.status === 'success' || file.status === 'error')) return
    const success = list.filter((file) => file.status === 'success').length
    const failed = list.filter((file) => file.status === 'error').length
    onUploadAll({ total: list.length, success, failed })
  }

  async function startUploadAll() {
    if (isUploading) return
    const pending = filesRef.current.filter((file) => file.status === 'pending' || file.status === 'error')
    if (pending.length === 0) return
    setIsUploading(true)
    for (const item of pending) {
      await uploadSingle(item)
    }
    setIsUploading(false)
    emitResultIfDone()
  }

  async function retryFile(item: UploadItem) {
    if (isUploading) return
    setIsUploading(true)
    await uploadSingle(item)
    setIsUploading(false)
    emitResultIfDone()
  }

  function removeFile(uid: number) {
    applyFiles((previous) => previous.filter((file) => file.uid !== uid))
  }

  function clearAll() {
    applyFiles(() => [])
  }

  return (
    <div className='flex flex-col gap-4'>
      <Tabs
        value={activeFilter}
        onValueChange={(value) => {
          setActiveFilter(value)
          if (inputRef.current) inputRef.current.value = ''
        }}
      >
        <TabsList>
          {FILTER_OPTIONS.map((option) => (
            <TabsTrigger key={option.value} value={option.value}>
              {option.label}
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>

      <div
        role='button'
        tabIndex={0}
        onClick={() => inputRef.current?.click()}
        onKeyDown={(event) => {
          if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault()
            inputRef.current?.click()
          }
        }}
        onDragOver={(event) => {
          event.preventDefault()
          setIsDragover(true)
        }}
        onDragLeave={(event) => {
          event.preventDefault()
          setIsDragover(false)
        }}
        onDrop={handleDrop}
        className={cn(
          'cursor-pointer rounded-lg border-2 border-dashed border-border px-5 py-[30px] text-center transition-colors hover:border-primary',
          isDragover && 'border-primary bg-muted'
        )}
      >
        <Upload className='mx-auto mb-2 size-10 text-muted-foreground' />
        <p className='mb-2 text-sm text-muted-foreground'>
          将文件拖到此处，或<span className='text-primary'>点击上传</span>
        </p>
        <p className='my-1 text-xs text-muted-foreground'>
          支持格式：PDF 文档、PPT、MP4、WebM（图片请粘贴到图文正文）
        </p>
        <p className='my-1 text-xs text-muted-foreground'>视频文件最大200MB，其他文件最大50MB</p>
      </div>
      <input
        ref={inputRef}
        type='file'
        accept={currentAccept}
        multiple
        className='hidden'
        onChange={handleSelect}
      />

      {files.length > 0 && (
        <div>
          <div className='mb-3 flex flex-wrap items-center justify-between gap-2 border-b pb-3'>
            <span className='text-sm font-medium text-muted-foreground'>
              已上传 {successCount}/{files.length} 个文件
            </span>
            <div className='flex items-center gap-2'>
              {files.some((file) => file.status === 'pending' || file.status === 'error') && (
                <Button size='sm' disabled={isUploading} onClick={() => void startUploadAll()}>
                  {isUploading && <Loader2 className='animate-spin' />}
                  {isUploading ? '上传中...' : '全部上传'}
                </Button>
              )}
              <Button size='sm' variant='outline' onClick={clearAll}>
                清空列表
              </Button>
            </div>
          </div>
          <div className='flex max-h-[400px] flex-col gap-2.5 overflow-y-auto'>
            {files.map((file) => (
              <div
                key={file.uid}
                className={cn(
                  'flex flex-wrap items-center gap-3 rounded-lg border p-3',
                  file.status === 'error' && 'border-destructive bg-destructive/10',
                  file.status === 'success' && 'border-success bg-success/10'
                )}
              >
                <div className='flex min-w-0 flex-1 items-center gap-2.5'>
                  {file.category === 'video' ? (
                    <Video className='size-5 shrink-0 text-muted-foreground' />
                  ) : (
                    <FileText className='size-5 shrink-0 text-muted-foreground' />
                  )}
                  <div className='min-w-0 flex-1'>
                    <div className='flex items-center gap-2'>
                      <span className='truncate text-sm' title={file.name}>
                        {file.name}
                      </span>
                      <StatusBadge
                        label={CATEGORY_LABELS[file.category] || '文件'}
                        tone={CATEGORY_TONES[file.category] || 'neutral'}
                      />
                    </div>
                    <span className='mt-0.5 block text-xs text-muted-foreground'>
                      {formatFileSize(file.size)}
                    </span>
                  </div>
                </div>
                <div className='w-[180px] shrink-0 max-[768px]:w-full'>
                  {file.status === 'pending' ? (
                    <span className='text-sm text-muted-foreground'>等待上传</span>
                  ) : file.status === 'uploading' ? (
                    <div className='flex items-center gap-1.5'>
                      <Loader2 className='size-4 shrink-0 animate-spin text-muted-foreground' />
                      <div
                        className='h-1.5 flex-1 overflow-hidden rounded-full bg-muted'
                        role='progressbar'
                        aria-valuenow={file.percentage}
                        aria-valuemin={0}
                        aria-valuemax={100}
                      >
                        <div className='h-full rounded-full bg-primary' style={{ width: `${file.percentage}%` }} />
                      </div>
                      <span className='w-9 text-end text-xs tabular-nums text-muted-foreground'>
                        {file.percentage}%
                      </span>
                    </div>
                  ) : file.status === 'success' ? (
                    <span className='inline-flex items-center gap-1.5 text-sm text-success'>
                      <Check className='size-4' /> 上传成功
                    </span>
                  ) : (
                    <span
                      className='inline-flex items-center gap-1.5 text-sm text-destructive'
                      title={file.errorMsg || undefined}
                    >
                      <X className='size-4' /> 上传失败
                    </span>
                  )}
                </div>
                <div className='flex shrink-0 items-center gap-1.5'>
                  {file.status === 'error' && (
                    <Button
                      size='icon'
                      variant='outline'
                      className='size-8'
                      aria-label='重试上传'
                      title='重试上传'
                      disabled={isUploading}
                      onClick={() => void retryFile(file)}
                    >
                      <RotateCw />
                    </Button>
                  )}
                  <Button
                    size='icon'
                    variant='outline'
                    className='size-8 text-destructive'
                    aria-label='移除文件'
                    title='移除文件'
                    onClick={() => removeFile(file.uid)}
                  >
                    <Trash2 />
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

export function FileUploadDialog({
  open,
  onOpenChange,
  chapterId,
  initialFilter,
  typeLabel,
  onUploadAll,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  chapterId: number
  initialFilter: string
  typeLabel: string
  onUploadAll: (result: UploadAllResult) => void
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className='sm:max-w-[720px]' onInteractOutside={(event) => event.preventDefault()}>
        <DialogHeader>
          <DialogTitle>上传{typeLabel}文件</DialogTitle>
          <DialogDescription>选择本地文件后点击「全部上传」，可拖拽或点击区域选择文件。</DialogDescription>
        </DialogHeader>
        <FileUploadPanel chapterId={chapterId} initialFilter={initialFilter} onUploadAll={onUploadAll} />
        <DialogFooter>
          <Button type='button' variant='outline' onClick={() => onOpenChange(false)}>
            关闭
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
