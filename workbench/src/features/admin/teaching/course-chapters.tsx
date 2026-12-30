import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useMutation } from '@tanstack/react-query'
import { Plus } from 'lucide-react'
import { toast } from 'sonner'
import { adminApi, type AdminChapter, type ChapterPayload } from '@/api/admin'
import { apiErrorMessage } from '@/api/client'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form'
import { Input } from '@/components/ui/input'

const chapterSchema = z.object({
  title: z.string().trim().min(1, '请输入章节标题').max(100, '标题不超过 100 个字符'),
  duration: z.number().min(0, '时长不能为负').max(9999, '时长不超过 9999 分钟'),
})

type ChapterValues = z.infer<typeof chapterSchema>

export function CourseChapters({
  courseId,
  chapters,
  loading = false,
  onChanged,
}: {
  courseId: number
  chapters: AdminChapter[]
  loading?: boolean
  onChanged: () => void
}) {
  const [dialogOpen, setDialogOpen] = useState(false)
  const [editing, setEditing] = useState<AdminChapter | null>(null)
  const [pendingEdit, setPendingEdit] = useState<ChapterValues | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<AdminChapter | null>(null)

  const form = useForm<ChapterValues>({
    resolver: zodResolver(chapterSchema),
    defaultValues: { title: '', duration: 0 },
  })

  function openChapterDialog(chapter?: AdminChapter) {
    setEditing(chapter ?? null)
    form.reset({ title: chapter?.title ?? '', duration: chapter?.duration ?? 0 })
    setDialogOpen(true)
  }

  const createMutation = useMutation({
    mutationFn: (values: ChapterValues) => adminApi.createChapter(courseId, values),
    onSuccess: () => {
      toast.success('已创建')
      setDialogOpen(false)
      onChanged()
    },
    onError: (error) => toast.error(apiErrorMessage(error, '保存章节失败')),
  })

  const updateMutation = useMutation({
    mutationFn: ({ chapterId, values }: { chapterId: number; values: ChapterValues }) =>
      adminApi.updateChapter(chapterId, { title: values.title, duration: values.duration }),
    onSuccess: () => {
      toast.success('已更新')
      setPendingEdit(null)
      setDialogOpen(false)
      onChanged()
    },
    onError: (error) => toast.error(apiErrorMessage(error, '保存章节失败')),
  })

  const moveMutation = useMutation({
    mutationFn: async (pair: { current: AdminChapter; target: AdminChapter }) => {
      await adminApi.updateChapter(pair.current.chapter_id, { order_num: pair.target.order_num } as ChapterPayload)
      await adminApi.updateChapter(pair.target.chapter_id, { order_num: pair.current.order_num } as ChapterPayload)
    },
    onSuccess: () => {
      toast.success('排序已更新')
      onChanged()
    },
    onError: (error) => toast.error(apiErrorMessage(error, '排序失败')),
  })

  const deleteMutation = useMutation({
    mutationFn: (chapterId: number) => adminApi.deleteChapter(chapterId),
    onSuccess: () => {
      toast.success('已删除')
      setDeleteTarget(null)
      onChanged()
    },
    onError: (error) => toast.error(apiErrorMessage(error, '删除章节失败')),
  })

  function submitChapter(values: ChapterValues) {
    if (editing) {
      setPendingEdit(values)
      return
    }
    createMutation.mutate(values)
  }

  function moveChapter(chapter: AdminChapter, delta: -1 | 1) {
    const index = chapters.findIndex((item) => item.chapter_id === chapter.chapter_id)
    const target = chapters[index + delta]
    if (!target || moveMutation.isPending) return
    moveMutation.mutate({ current: chapter, target })
  }

  const submitting = createMutation.isPending || updateMutation.isPending

  return (
    <section className='space-y-2 border-t pt-3'>
      <div className='flex items-center justify-between gap-2'>
        <h3 className='text-sm font-semibold'>章节管理</h3>
        <Button type='button' variant='outline' size='sm' onClick={() => openChapterDialog()}>
          <Plus data-icon='inline-start' /> 新增章节
        </Button>
      </div>
      {loading && <p className='text-xs text-muted-foreground'>正在加载章节…</p>}
      {!loading && chapters.length === 0 && (
        <p className='text-xs text-muted-foreground'>暂无章节</p>
      )}
      {!loading &&
        chapters.map((chapter, index) => (
          <div
            key={chapter.chapter_id}
            className='flex flex-wrap items-center gap-2 border-b border-dashed py-2 text-sm'
          >
            <span className='w-5 text-xs text-muted-foreground'>{index + 1}</span>
            <span className='min-w-0 flex-1 truncate'>{chapter.title}</span>
            <span className='text-xs text-muted-foreground'>{chapter.duration ?? 0} 分钟</span>
            <Button type='button' variant='link' size='sm' className='h-auto px-1' onClick={() => openChapterDialog(chapter)}>
              编辑
            </Button>
            <Button
              type='button'
              variant='link'
              size='sm'
              className='h-auto px-1'
              disabled={index === 0 || moveMutation.isPending}
              onClick={() => moveChapter(chapter, -1)}
            >
              上移
            </Button>
            <Button
              type='button'
              variant='link'
              size='sm'
              className='h-auto px-1'
              disabled={index === chapters.length - 1 || moveMutation.isPending}
              onClick={() => moveChapter(chapter, 1)}
            >
              下移
            </Button>
            <Button
              type='button'
              variant='link'
              size='sm'
              className='h-auto px-1 text-destructive'
              onClick={() => setDeleteTarget(chapter)}
            >
              删除
            </Button>
          </div>
        ))}

      <Dialog open={dialogOpen} onOpenChange={(next) => { if (!submitting) setDialogOpen(next) }}>
        <DialogContent className='sm:max-w-lg'>
          <DialogHeader>
            <DialogTitle>{editing ? '编辑章节' : '新增章节'}</DialogTitle>
            <DialogDescription>章节保存后直接生效，必要时会同步已发布版本。</DialogDescription>
          </DialogHeader>
          <Form {...form}>
            <form onSubmit={form.handleSubmit(submitChapter)} className='space-y-4' noValidate>
              <FormField
                control={form.control}
                name='title'
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>章节标题</FormLabel>
                    <FormControl>
                      <Input placeholder='章节标题' maxLength={100} {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name='duration'
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>时长(分钟)</FormLabel>
                    <FormControl>
                      <Input
                        type='number'
                        min={0}
                        max={9999}
                        value={Number.isFinite(field.value) ? field.value : 0}
                        onChange={(event) => field.onChange(event.target.value === '' ? 0 : Number(event.target.value))}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <DialogFooter>
                <Button type='button' variant='outline' onClick={() => setDialogOpen(false)} disabled={submitting}>
                  取消
                </Button>
                <Button type='submit' disabled={submitting}>
                  {submitting ? '保存中…' : '保存'}
                </Button>
              </DialogFooter>
            </form>
          </Form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={pendingEdit !== null}
        onOpenChange={(next) => { if (!next && !updateMutation.isPending) setPendingEdit(null) }}
        title='直接生效确认'
        desc='管理员保存将直接生效并同步已发布版本（不走审核队列），确认保存？'
        confirmText='确认保存'
        isLoading={updateMutation.isPending}
        handleConfirm={() => {
          if (pendingEdit && editing) {
            updateMutation.mutate({ chapterId: editing.chapter_id, values: pendingEdit })
          }
        }}
      />

      <ConfirmDialog
        open={deleteTarget !== null}
        onOpenChange={(next) => { if (!next && !deleteMutation.isPending) setDeleteTarget(null) }}
        title='删除章节'
        desc='确定删除该章节？'
        confirmText='删除'
        destructive
        isLoading={deleteMutation.isPending}
        handleConfirm={() => { if (deleteTarget) deleteMutation.mutate(deleteTarget.chapter_id) }}
      />
    </section>
  )
}