import { useEffect, useRef, useState } from 'react'
import { EditorView, placeholder as placeholderExtension } from '@codemirror/view'
import { basicSetup } from 'codemirror'
import { markdown } from '@codemirror/lang-markdown'
import {
  Bold, Code, Heading2, Image as ImageIcon, Italic, Link as LinkIcon, List, ListOrdered,
  ListTodo, Quote, Sigma, Table2,
} from 'lucide-react'
import { toast } from 'sonner'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'

type MarkdownEditorProps = {
  value: string
  onChange?: (value: string) => void
  placeholder?: string
  height?: number
  onUploadImage?: (file: File) => Promise<string>
  className?: string
}

function wrapSelection(view: EditorView, before: string, after = '', hint = '文本') {
  const { from, to } = view.state.selection.main
  const selected = view.state.sliceDoc(from, to) || hint
  const insert = before + selected + after
  view.dispatch({ changes: { from, to, insert }, selection: { anchor: from + before.length + selected.length } })
  view.focus()
}

function prefixSelection(view: EditorView, prefix: string) {
  const { from, to } = view.state.selection.main
  const line = view.state.doc.lineAt(from)
  view.dispatch({ changes: { from: line.from, insert: prefix }, selection: { anchor: from + prefix.length, head: to + prefix.length } })
  view.focus()
}

function insertBlock(view: EditorView, text: string) {
  const { from, to } = view.state.selection.main
  const needsNewline = from > 0 && view.state.sliceDoc(from - 1, from) !== '\n'
  const insert = (needsNewline ? '\n' : '') + text + '\n'
  view.dispatch({ changes: { from, to, insert }, selection: { anchor: from + insert.length } })
  view.focus()
}

export function MarkdownEditor({
  value, onChange, placeholder = '请输入 Markdown 内容…', height = 480, onUploadImage, className,
}: MarkdownEditorProps) {
  const hostRef = useRef<HTMLDivElement>(null)
  const viewRef = useRef<EditorView | null>(null)
  const onChangeRef = useRef(onChange)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const uploadRef = useRef(onUploadImage)
  const [uploading, setUploading] = useState(false)
  onChangeRef.current = onChange
  uploadRef.current = onUploadImage

  useEffect(() => {
    if (!hostRef.current) return
    const view = new EditorView({
      parent: hostRef.current,
      doc: value,
      extensions: [
        basicSetup,
        markdown(),
        EditorView.lineWrapping,
        placeholderExtension(placeholder),
        EditorView.updateListener.of((update) => {
          if (update.docChanged) onChangeRef.current?.(update.state.doc.toString())
        }),
      ],
    })
    viewRef.current = view
    return () => {
      view.destroy()
      viewRef.current = null
    }
    // 只在挂载时创建编辑器，外部 props 变化通过下面的同步 effect 处理。
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    const view = viewRef.current
    if (!view) return
    const current = view.state.doc.toString()
    if (current === value) return
    view.dispatch({ changes: { from: 0, to: current.length, insert: value } })
  }, [value])

  const withView = (action: (view: EditorView) => void) => {
    const view = viewRef.current
    if (view) action(view)
  }

  async function handleImageFile(file: File) {
    const upload = uploadRef.current
    if (!upload) {
      toast.info('请使用编辑器工具栏的图片插入功能')
      return
    }
    setUploading(true)
    try {
      const url = await upload(file)
      withView((view) => wrapSelection(view, `![${file.name.replace(/[[\]]/g, '')}](`, ')', url))
      toast.success('图片已上传')
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '图片上传失败')
    } finally {
      setUploading(false)
      if (fileInputRef.current) fileInputRef.current.value = ''
    }
  }

  return (
    <div className={cn('overflow-hidden rounded-lg border bg-card', className)}>
      <div className='flex flex-wrap items-center gap-0.5 border-b bg-muted/40 p-1.5'>
        <Button type='button' variant='ghost' size='icon' className='size-8' title='二级标题' aria-label='插入二级标题' onClick={() => withView((view) => prefixSelection(view, '## '))}><Heading2 /></Button>
        <Button type='button' variant='ghost' size='icon' className='size-8' title='加粗' aria-label='加粗' onClick={() => withView((view) => wrapSelection(view, '**', '**'))}><Bold /></Button>
        <Button type='button' variant='ghost' size='icon' className='size-8' title='斜体' aria-label='斜体' onClick={() => withView((view) => wrapSelection(view, '*', '*'))}><Italic /></Button>
        <Button type='button' variant='ghost' size='icon' className='size-8' title='行内代码' aria-label='行内代码' onClick={() => withView((view) => wrapSelection(view, '`', '`'))}><Code /></Button>
        <Button type='button' variant='ghost' size='icon' className='size-8' title='引用' aria-label='引用' onClick={() => withView((view) => prefixSelection(view, '> '))}><Quote /></Button>
        <Button type='button' variant='ghost' size='icon' className='size-8' title='无序列表' aria-label='无序列表' onClick={() => withView((view) => prefixSelection(view, '- '))}><List /></Button>
        <Button type='button' variant='ghost' size='icon' className='size-8' title='有序列表' aria-label='有序列表' onClick={() => withView((view) => prefixSelection(view, '1. '))}><ListOrdered /></Button>
        <Button type='button' variant='ghost' size='icon' className='size-8' title='任务列表' aria-label='任务列表' onClick={() => withView((view) => prefixSelection(view, '- [ ] '))}><ListTodo /></Button>
        <Button type='button' variant='ghost' size='icon' className='size-8' title='链接' aria-label='插入链接' onClick={() => withView((view) => wrapSelection(view, '[', '](https://)', '链接文字'))}><LinkIcon /></Button>
        <Button type='button' variant='ghost' size='icon' className='size-8' title='表格' aria-label='插入表格' onClick={() => withView((view) => insertBlock(view, '| 列 1 | 列 2 |\n| --- | --- |\n| 内容 | 内容 |'))}><Table2 /></Button>
        <Button type='button' variant='ghost' size='icon' className='size-8' title='代码块' aria-label='插入代码块' onClick={() => withView((view) => insertBlock(view, '```\n\n```'))}><Code /></Button>
        <Button type='button' variant='ghost' size='icon' className='size-8' title='公式块' aria-label='插入公式块' onClick={() => withView((view) => insertBlock(view, '$$\n\n$$'))}><Sigma /></Button>
        <Button type='button' variant='ghost' size='icon' className='size-8' title='图片' aria-label='上传图片' disabled={uploading} onClick={() => fileInputRef.current?.click()}><ImageIcon /></Button>
        {uploading && <span className='ps-1 text-xs text-muted-foreground'>上传中…</span>}
        <input ref={fileInputRef} type='file' accept='image/*' className='hidden' onChange={(event) => { const file = event.target.files?.[0]; if (file) void handleImageFile(file) }} />
      </div>
      <div ref={hostRef} style={{ minHeight: height }} className='overflow-auto [&_.cm-editor]:min-h-full' />
    </div>
  )
}
