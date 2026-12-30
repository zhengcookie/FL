import { useState } from 'react'
import { FileText, Image as ImageIcon, MonitorPlay, Video } from 'lucide-react'
import type { ChapterFileDTO, ChapterReviewSnapshotDTO } from '@/api/generated/admin'
import { apiErrorMessage } from '@/api/client'
import { formatDateTime } from '@/lib/format'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { FilePreview } from '@/components/file-preview'
import { MarkdownContent } from '@/components/markdown-content'
import { PageError, TableSkeleton } from '@/components/feedback-states'
import { StatusBadge } from '@/components/status-badge'
import { describeFileCategory, describeFileSource } from './shared'

function FileTypeIcon({ contentType }: { contentType: string }) {
  if (contentType === 'video') return <Video className='size-4 text-muted-foreground' />
  if (contentType === 'ppt') return <MonitorPlay className='size-4 text-muted-foreground' />
  if (contentType === 'image') return <ImageIcon className='size-4 text-muted-foreground' />
  return <FileText className='size-4 text-muted-foreground' />
}

export function ChapterSnapshotDialog({
  open,
  onOpenChange,
  snapshot,
  loading,
  error,
  retrying,
  onRetry,
  onApprove,
  onReject,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  snapshot: ChapterReviewSnapshotDTO | null
  loading: boolean
  error: unknown
  retrying: boolean
  onRetry: () => void
  onApprove: () => void
  onReject: () => void
}) {
  const [previewFileKey, setPreviewFileKey] = useState('')

  const [prevOpen, setPrevOpen] = useState(open)
  if (prevOpen !== open) {
    setPrevOpen(open)
    if (!open) setPreviewFileKey('')
  }
  const snapshotId = snapshot?.chapter_id ?? null
  const [prevSnapshotId, setPrevSnapshotId] = useState(snapshotId)
  if (prevSnapshotId !== snapshotId) {
    setPrevSnapshotId(snapshotId)
    setPreviewFileKey('')
  }

  function togglePreviewFile(file: ChapterFileDTO) {
    const key = `${file.source}-${file.file_id}`
    setPreviewFileKey((prev) => (prev === key ? '' : key))
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className='max-h-[90vh] overflow-y-auto sm:max-w-3xl'>
        <DialogHeader>
          <DialogTitle>在审快照预览</DialogTitle>
          <DialogDescription>预览的是提交时冻结的快照，讲师后续改动不影响在审内容。</DialogDescription>
        </DialogHeader>
        {loading ? (
          <TableSkeleton rows={4} columns={2} />
        ) : error ? (
          <PageError
            title='快照加载失败'
            description={apiErrorMessage(error, '请稍后重试。')}
            onRetry={onRetry}
            retrying={retrying}
          />
        ) : snapshot ? (
          <div className='space-y-4'>
            <div className='flex flex-wrap items-center gap-2'>
              <span className='text-lg font-semibold'>{snapshot.chapter_title}</span>
              <span className='text-sm text-muted-foreground'>{snapshot.course_name}</span>
              <StatusBadge label={`提交于 ${formatDateTime(snapshot.frozen_at)}`} tone='warning' />
            </div>
            <div className='space-y-2'>
              <div className='text-sm font-semibold text-muted-foreground'>正文</div>
              {!snapshot.content ? (
                <p className='text-sm text-muted-foreground'>（空正文）</p>
              ) : (
                <MarkdownContent
                  content={snapshot.content}
                  subset='chapter'
                  className='max-h-[340px] overflow-y-auto rounded-md bg-muted p-3'
                />
              )}
            </div>
            <div className='space-y-2'>
              <div className='text-sm font-semibold text-muted-foreground'>
                文件挂接清单（{snapshot.files.length}）
              </div>
              {snapshot.files.length === 0 ? (
                <p className='text-sm text-muted-foreground'>本章节无附件</p>
              ) : (
                <ul className='space-y-2'>
                  {snapshot.files.map((file) => {
                    const key = `${file.source}-${file.file_id}`
                    const category = describeFileCategory(file.content_type)
                    const source = describeFileSource(file.source)
                    const expanded = previewFileKey === key
                    return (
                      <li key={key} className='rounded-md bg-muted/60 p-3'>
                        <div className='flex flex-wrap items-center gap-2'>
                          <FileTypeIcon contentType={file.content_type} />
                          <span className='break-all text-sm'>{file.file_name}</span>
                          <StatusBadge label={category.label} tone={category.tone} />
                          <StatusBadge label={source.label} tone={source.tone} />
                          <Button
                            type='button'
                            variant='link'
                            size='sm'
                            className='ms-auto h-auto px-1'
                            onClick={() => togglePreviewFile(file)}
                          >
                            {expanded ? '收起' : '预览'}
                          </Button>
                        </div>
                        {expanded && (
                          <div className='mt-3'>
                            <FilePreview
                              url={file.file_url}
                              fileName={file.file_name}
                              contentType={file.content_type}
                              chapterId={snapshot.chapter_id}
                            />
                          </div>
                        )}
                      </li>
                    )
                  })}
                </ul>
              )}
            </div>
          </div>
        ) : null}
        <DialogFooter>
          <Button type='button' variant='outline' onClick={() => onOpenChange(false)}>
            关闭
          </Button>
          <Button type='button' variant='destructive' onClick={onReject} disabled={!snapshot}>
            驳回
          </Button>
          <Button type='button' onClick={onApprove} disabled={!snapshot}>
            通过
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}