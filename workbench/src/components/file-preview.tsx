import { useQuery } from '@tanstack/react-query'
import { ChevronLeft, ChevronRight, Download, FileText } from 'lucide-react'
import { useState } from 'react'
import { courseApi } from '@/api/course'
import { resolveFileUrl } from '@/utils/fileUrl'
import { Button } from '@/components/ui/button'
import { PageError, TableSkeleton } from '@/components/feedback-states'

export type PreviewKind = 'image' | 'video' | 'pdf' | 'ppt' | 'document' | 'unknown'

export function previewKindOf(fileName?: string | null, contentType?: string | null): PreviewKind {
  const type = (contentType || '').toLowerCase()
  const name = (fileName || '').toLowerCase()
  const ext = name.includes('.') ? name.split('.').pop() ?? '' : ''
  if (type === 'image' || ['png', 'jpg', 'jpeg', 'gif', 'webp', 'bmp', 'svg'].includes(ext)) return 'image'
  if (type === 'video' || ['mp4', 'webm', 'mov', 'm4v'].includes(ext)) return 'video'
  if (type === 'ppt' || ['ppt', 'pptx'].includes(ext)) return 'ppt'
  if (type === 'document' || ext === 'pdf') return ext === 'pdf' || type === 'pdf' ? 'pdf' : 'document'
  if (ext === 'pdf') return 'pdf'
  if (ext === 'doc' || ext === 'docx' || ext === 'xls' || ext === 'xlsx' || ext === 'csv') return 'document'
  if (['doc', 'docx', 'xls', 'xlsx', 'csv', 'txt', 'zip'].includes(ext)) return 'document'
  return 'unknown'
}

function DownloadButton({ url, fileName }: { url: string; fileName?: string | null }) {
  const resolved = resolveFileUrl(url)
  return (
    <Button variant='outline' size='sm' asChild>
      <a href={resolved} target='_blank' rel='noreferrer' download={fileName || undefined}>
        <Download data-icon='inline-start' /> 下载文件
      </a>
    </Button>
  )
}

function PptPreview({ chapterId, url, fileName }: { chapterId: number; url: string; fileName?: string | null }) {
  const [index, setIndex] = useState(0)
  const query = useQuery({
    queryKey: ['chapter-slides', chapterId],
    queryFn: () => courseApi.getChapterSlides(chapterId),
  })
  if (query.isPending) return <TableSkeleton rows={3} columns={2} />
  if (query.isError) return <PageError title='幻灯片加载失败' description='请稍后重试。' onRetry={() => void query.refetch()} />
  const slides = query.data?.slides ?? []
  if (slides.length === 0) {
    return (
      <div className='flex flex-col items-center gap-3 rounded-lg border border-dashed p-8 text-sm text-muted-foreground'>
        <FileText className='size-6' />
        <span>幻灯片尚未生成，可下载原文件查看。</span>
        <DownloadButton url={url} fileName={fileName} />
      </div>
    )
  }
  const current = Math.min(index, slides.length - 1)
  return (
    <div className='space-y-3'>
      <div className='overflow-hidden rounded-lg border bg-muted/30'>
        <img src={resolveFileUrl(slides[current])} alt={`第 ${current + 1} 页幻灯片`} className='mx-auto max-h-[460px] object-contain' />
      </div>
      <div className='flex items-center justify-between gap-2'>
        <div className='flex items-center gap-1'>
          <Button variant='outline' size='icon' aria-label='上一页' disabled={current <= 0} onClick={() => setIndex(current - 1)}><ChevronLeft /></Button>
          <span className='px-2 text-sm text-muted-foreground'>{current + 1} / {slides.length}</span>
          <Button variant='outline' size='icon' aria-label='下一页' disabled={current >= slides.length - 1} onClick={() => setIndex(current + 1)}><ChevronRight /></Button>
        </div>
        <DownloadButton url={url} fileName={fileName} />
      </div>
    </div>
  )
}

export function FilePreview({
  url, fileName, contentType, chapterId, className,
}: {
  url: string
  fileName?: string | null
  contentType?: string | null
  chapterId?: number | null
  className?: string
}) {
  const kind = previewKindOf(fileName, contentType)
  const src = resolveFileUrl(url)
  if (kind === 'image') return <img src={src} alt={fileName || '图片预览'} className={className ?? 'max-h-[460px] rounded-lg object-contain'} />
  if (kind === 'video') return <video src={src} controls preload='metadata' className={className ?? 'max-h-[460px] w-full rounded-lg bg-black'} />
  if (kind === 'pdf') return <iframe src={src} title={fileName || 'PDF 预览'} className={className ?? 'h-[520px] w-full rounded-lg border'} />
  if (kind === 'ppt' && chapterId) return <PptPreview chapterId={chapterId} url={url} fileName={fileName} />
  return (
    <div className={className ?? 'flex flex-col items-center gap-3 rounded-lg border border-dashed p-8 text-sm text-muted-foreground'}>
      <FileText className='size-6' />
      <span>{kind === 'ppt' ? '下载 PPT 后查看' : '此类型暂不支持内嵌预览'}</span>
      <DownloadButton url={url} fileName={fileName} />
    </div>
  )
}
