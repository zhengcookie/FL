import { Check, Eye, Loader2 } from 'lucide-react'
import { uploadTutorImage } from '@/api/vditor'
import { MarkdownEditor } from '@/components/markdown-editor'
import { StatusBadge } from '@/components/status-badge'
import { Button } from '@/components/ui/button'

export function ChapterContentTab({
  chapterId,
  content,
  onChange,
  contentChanged,
  canWrite,
  savingContent,
  onSave,
  onPreview,
}: {
  chapterId: number
  content: string
  onChange: (value: string) => void
  contentChanged: boolean
  canWrite: boolean
  savingContent: boolean
  onSave: () => void
  onPreview: () => void
}) {
  return (
    <div className='flex flex-col gap-3'>
      <div className='flex flex-wrap items-center justify-between gap-2'>
        <div className='flex items-center gap-2'>
          <span className='text-sm text-muted-foreground'>工作副本 · 使用 Markdown 编辑，支持实时预览</span>
          {contentChanged && <StatusBadge label='未保存' tone='warning' />}
        </div>
        <div className='flex items-center gap-2'>
          <Button size='sm' variant='outline' onClick={onPreview}>
            <Eye /> 发布端预览
          </Button>
          <Button size='sm' disabled={!canWrite || !contentChanged || savingContent} onClick={onSave}>
            {savingContent ? <Loader2 className='animate-spin' /> : <Check />} 保存正文
          </Button>
        </div>
      </div>
      <MarkdownEditor
        key={chapterId}
        value={content}
        onChange={onChange}
        height={560}
        onUploadImage={(file) => uploadTutorImage(chapterId, file)}
        placeholder='请输入章节正文内容（支持 Markdown 语法，可粘贴或上传图片）...'
      />
    </div>
  )
}
