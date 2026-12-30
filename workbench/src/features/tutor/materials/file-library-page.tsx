import { useMemo, useRef, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { FileText, Loader2, MoreHorizontal, Upload } from 'lucide-react'
import { toast } from 'sonner'
import { apiErrorMessage } from '@/api/client'
import { tutorFileApi, uploadFileInChunks, TUTOR_FILE_ACCEPT, type FileDTO, type FileListFilter } from '@/api/tutorfile'
import { formatFileSize } from '@/lib/format'
import { Page, PageHeader } from '@/components/page'
import { SectionCard } from '@/components/section-card'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { EmptyState, PageError, TableSkeleton } from '@/components/feedback-states'
import { StatusBadge } from '@/components/status-badge'
import { FilePreview } from '@/components/file-preview'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { describeFileAttach, describeFileCategory } from './helpers'
import { FileRenameDialog } from './file-rename-dialog'
import { FileAttachDialog } from './file-attach-dialog'

const TYPE_OPTIONS = [
  { label: '视频', value: 'video' },
  { label: '文档', value: 'document' },
  { label: '幻灯片', value: 'ppt' },
  { label: '图片', value: 'image' }
]
const ATTACH_OPTIONS = [
  { label: '已挂接', value: 'attached' },
  { label: '未挂接', value: 'unattached' }
]
const MAX_FILE_SIZE = 2 * 1024 * 1024 * 1024

export function TutorFileLibraryPage() {
  const queryClient = useQueryClient()
  const fileInputRef = useRef<HTMLInputElement | null>(null)

  const [typeFilter, setTypeFilter] = useState('')
  const [attachFilter, setAttachFilter] = useState('')
  const [dateFrom, setDateFrom] = useState('')
  const [dateTo, setDateTo] = useState('')
  const hasFilters = Boolean(typeFilter || attachFilter || dateFrom || dateTo)

  const query = useQuery({
    queryKey: ['tutor-materials', 'file-library', { typeFilter, attachFilter, dateFrom, dateTo }],
    queryFn: async () => {
      const filter: FileListFilter = {}
      if (typeFilter) filter.content_type = typeFilter
      if (attachFilter) filter.attached = attachFilter === 'attached'
      if (dateFrom) filter.created_from = dateFrom
      if (dateTo) filter.created_to = dateTo
      return (await tutorFileApi.listFiles(filter)).files || []
    },
    placeholderData: (previous) => previous
  })
  const files = useMemo(() => query.data ?? [], [query.data])

  const [uploading, setUploading] = useState(false)
  const [uploadingName, setUploadingName] = useState('')
  const [uploadPercent, setUploadPercent] = useState(0)

  const [previewOpen, setPreviewOpen] = useState(false)
  const [previewing, setPreviewing] = useState<FileDTO | null>(null)
  const [renamingFile, setRenamingFile] = useState<FileDTO | null>(null)
  const [attachFile, setAttachFile] = useState<FileDTO | null>(null)
  const [detachingFile, setDetachingFile] = useState<FileDTO | null>(null)
  const [deletingFile, setDeletingFile] = useState<FileDTO | null>(null)

  const detachMutation = useMutation({
    mutationFn: (file: FileDTO) => tutorFileApi.detachFile(file.file_id),
    onSuccess: () => {
      toast.success('已取消挂接')
      void queryClient.invalidateQueries({ queryKey: ['tutor-materials', 'file-library'] })
    },
    onError: (error) => toast.error(apiErrorMessage(error, '取消挂接失败'))
  })
  const deleteMutation = useMutation({
    mutationFn: (file: FileDTO) => tutorFileApi.deleteFile(file.file_id),
    onSuccess: (_data, file) => {
      toast.success('删除成功')
      if (previewing?.file_id === file.file_id) {
        setPreviewing(null)
        setPreviewOpen(false)
      }
      void queryClient.invalidateQueries({ queryKey: ['tutor-materials', 'file-library'] })
    },
    onError: (error) => toast.error(apiErrorMessage(error, '删除文件失败'))
  })

  function resetFilters() {
    setTypeFilter('')
    setAttachFilter('')
    setDateFrom('')
    setDateTo('')
  }

  function openPreview(file: FileDTO) {
    setPreviewing(file)
    setPreviewOpen(true)
  }

  async function handleUploadFile(file: File | undefined) {
    if (!file) return
    if (file.size > MAX_FILE_SIZE) {
      toast.error('文件大小不能超过 2GB')
      return
    }
    setUploading(true)
    setUploadingName(file.name)
    setUploadPercent(0)
    try {
      await uploadFileInChunks(file, (percent) => setUploadPercent(percent))
      toast.success(`「${file.name}」上传成功`)
      void queryClient.invalidateQueries({ queryKey: ['tutor-materials', 'file-library'] })
    } catch (error) {
      toast.error(apiErrorMessage(error, '上传失败'))
    } finally {
      setUploading(false)
    }
  }

  return (
    <Page>
      <PageHeader
        title='文件库'
        actions={(
          <>
            <input
              ref={fileInputRef}
              type='file'
              accept={TUTOR_FILE_ACCEPT}
              className='hidden'
              onChange={(event) => {
                const file = event.target.files?.[0]
                event.target.value = ''
                void handleUploadFile(file)
              }}
            />
            <Button disabled={uploading} onClick={() => fileInputRef.current?.click()}>
              {uploading ? <Loader2 className='animate-spin' data-icon='inline-start' /> : <Upload data-icon='inline-start' />}
              {uploading ? '上传中…' : '上传文件'}
            </Button>
          </>
        )}
      />

      {uploading && (
        <SectionCard contentClassName='flex flex-col gap-2'>
          <div className='flex items-center gap-3'>
            <p className='min-w-0 flex-1 truncate text-sm'>{uploadingName}</p>
            <span className='text-sm tabular-nums text-muted-foreground'>{uploadPercent}%</span>
          </div>
          <div
            className='h-2 w-full overflow-hidden rounded-full bg-muted'
            role='progressbar'
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={uploadPercent}
            aria-label='上传进度'
          >
            <div className='h-full rounded-full bg-primary transition-all' style={{ width: `${uploadPercent}%` }} />
          </div>
        </SectionCard>
      )}

      <SectionCard contentClassName='flex flex-wrap items-center gap-2'>
        <Select value={typeFilter || 'all'} onValueChange={(value) => setTypeFilter(value === 'all' ? '' : value)}>
          <SelectTrigger className='w-32' aria-label='全部类型'>
            <SelectValue placeholder='全部类型' />
          </SelectTrigger>
          <SelectContent>
            <SelectGroup>
              <SelectItem value='all'>全部类型</SelectItem>
              {TYPE_OPTIONS.map((option) => (
                <SelectItem key={option.value} value={option.value}>{option.label}</SelectItem>
              ))}
            </SelectGroup>
          </SelectContent>
        </Select>
        <Select value={attachFilter || 'all'} onValueChange={(value) => setAttachFilter(value === 'all' ? '' : value)}>
          <SelectTrigger className='w-36' aria-label='全部挂接状态'>
            <SelectValue placeholder='全部挂接状态' />
          </SelectTrigger>
          <SelectContent>
            <SelectGroup>
              <SelectItem value='all'>全部挂接状态</SelectItem>
              {ATTACH_OPTIONS.map((option) => (
                <SelectItem key={option.value} value={option.value}>{option.label}</SelectItem>
              ))}
            </SelectGroup>
          </SelectContent>
        </Select>
        <div className='flex items-center gap-2'>
          <Input
            type='date'
            value={dateFrom}
            max={dateTo || undefined}
            onChange={(event) => setDateFrom(event.target.value)}
            className='w-36'
            aria-label='开始日期'
          />
          <span className='text-sm text-muted-foreground'>至</span>
          <Input
            type='date'
            value={dateTo}
            min={dateFrom || undefined}
            onChange={(event) => setDateTo(event.target.value)}
            className='w-36'
            aria-label='结束日期'
          />
        </div>
        <Button variant='ghost' disabled={!hasFilters} onClick={resetFilters}>重置</Button>
      </SectionCard>

      {query.isError ? (
        <PageError
          title='文件库加载失败'
          description='未能获取文件列表，请检查网络后重试。'
          onRetry={() => void query.refetch()}
          retrying={query.isFetching && !query.isPending}
        />
      ) : query.isPending ? (
        <div className='rounded-lg border'><TableSkeleton rows={3} columns={2} /></div>
      ) : files.length === 0 ? (
        <EmptyState title='文件库是空的' />
      ) : (
        <div className='flex flex-col gap-3'>
          {files.map((file) => {
            const category = describeFileCategory(file.content_type)
            const attach = describeFileAttach(file)
            return (
              <div
                key={file.file_id}
                className='flex items-center gap-4 rounded-xl border bg-card p-4 transition-colors hover:bg-muted/30'
              >
                <button
                  type='button'
                  className='flex min-w-0 flex-1 items-center gap-4 text-left'
                  onClick={() => openPreview(file)}
                >
                  <FileText className='size-5 shrink-0 text-muted-foreground' />
                  <div className='min-w-0 flex-1'>
                    <p className='truncate text-base font-medium'>{file.file_name}</p>
                    <div className='mt-1 flex flex-wrap items-center gap-3 text-xs text-muted-foreground'>
                      <StatusBadge label={category.label} tone={category.tone} />
                      <StatusBadge label={attach.label} tone={attach.tone} />
                      <span className='tabular-nums'>{formatFileSize(file.file_size)}</span>
                    </div>
                  </div>
                </button>
                <div className='shrink-0' onClick={(event) => event.stopPropagation()}>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant='ghost' size='icon' className='size-8' aria-label={`文件 ${file.file_name} 操作`}>
                        <MoreHorizontal />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align='end'>
                      <DropdownMenuItem onSelect={() => setRenamingFile(file)}>改名</DropdownMenuItem>
                      {file.chapter_id ? (
                        <DropdownMenuItem onSelect={() => setDetachingFile(file)}>取消挂接（回文件库）</DropdownMenuItem>
                      ) : (
                        <DropdownMenuItem onSelect={() => setAttachFile(file)}>挂接到章节</DropdownMenuItem>
                      )}
                      <DropdownMenuSeparator />
                      <DropdownMenuItem variant='destructive' onSelect={() => setDeletingFile(file)}>删除</DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>
              </div>
            )
          })}
        </div>
      )}

      <Dialog
        open={previewOpen}
        onOpenChange={(open) => {
          setPreviewOpen(open)
          if (!open) setPreviewing(null)
        }}
      >
        <DialogContent className='max-h-[90vh] overflow-y-auto sm:max-w-[760px]'>
          <DialogHeader>
            <DialogTitle>{previewing?.file_name || '预览'}</DialogTitle>
            <DialogDescription>文件预览</DialogDescription>
          </DialogHeader>
          {previewing && (
            <div className='min-h-[200px]'>
              <FilePreview
                url={previewing.file_url}
                fileName={previewing.file_name}
                contentType={previewing.content_type}
                chapterId={previewing.chapter_id || null}
              />
            </div>
          )}
        </DialogContent>
      </Dialog>

      <FileRenameDialog
        open={renamingFile !== null}
        file={renamingFile}
        onOpenChange={(open) => { if (!open) setRenamingFile(null) }}
      />
      <FileAttachDialog
        open={attachFile !== null}
        file={attachFile}
        onOpenChange={(open) => { if (!open) setAttachFile(null) }}
      />
      <ConfirmDialog
        open={detachingFile !== null}
        onOpenChange={(open) => { if (!open && !detachMutation.isPending) setDetachingFile(null) }}
        title='取消挂接'
        desc={`取消挂接「${detachingFile?.file_name ?? ''}」？文件将回到文件库未挂状态。`}
        confirmText='确定'
        cancelBtnText='取消'
        isLoading={detachMutation.isPending}
        handleConfirm={() => {
          if (!detachingFile) return
          detachMutation.mutate(detachingFile, { onSettled: () => setDetachingFile(null) })
        }}
      />
      <ConfirmDialog
        open={deletingFile !== null}
        onOpenChange={(open) => { if (!open && !deleteMutation.isPending) setDeletingFile(null) }}
        title='删除文件'
        desc={`确认删除「${deletingFile?.file_name ?? ''}」？删除后无法恢复。`}
        confirmText='删除'
        cancelBtnText='取消'
        destructive
        isLoading={deleteMutation.isPending}
        handleConfirm={() => {
          if (!deletingFile) return
          deleteMutation.mutate(deletingFile, { onSettled: () => setDeletingFile(null) })
        }}
      />
    </Page>
  )
}
