import { useEffect } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useQueryClient } from '@tanstack/react-query'
import { Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import { apiErrorMessage } from '@/api/client'
import { tutorApi, type TutorChapterDetail } from '@/api/tutor'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { tutorKeys } from './query-keys'

const schema = z.object({
  title: z.string().trim().min(1, '请输入章节标题').max(100, '章节标题不能超过 100 个字'),
  description: z.string(),
  duration: z.number().min(0, '预计时长不能小于 0').max(9999, '预计时长不能超过 9999 分钟'),
})

type MetaValues = z.infer<typeof schema>

export function ChapterMetaDialog({
  open,
  onOpenChange,
  detail,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  detail: TutorChapterDetail | null
}) {
  const queryClient = useQueryClient()
  const form = useForm<MetaValues>({
    resolver: zodResolver(schema),
    defaultValues: { title: '', description: '', duration: 0 },
  })
  const submitting = form.formState.isSubmitting
  const rootError = form.formState.errors.root?.message
  const titleLength = form.watch('title').length

  useEffect(() => {
    if (!open) return
    form.reset({
      title: detail?.title || '',
      description: detail?.description || '',
      duration: detail?.duration || 0,
    })
    form.clearErrors()
  }, [open, detail?.chapter_id, detail?.title, detail?.description, detail?.duration, form])

  async function onSubmit(values: MetaValues) {
    if (!detail) return
    try {
      const title = values.title.trim()
      const updated = await tutorApi.updateChapter(detail.chapter_id, {
        title,
        description: values.description,
        duration: values.duration,
      })
      toast.success('章节信息更新成功')
      queryClient.setQueryData<TutorChapterDetail>(tutorKeys.chapter(detail.chapter_id), (previous) =>
        previous
          ? {
              ...previous,
              title,
              description: values.description,
              duration: values.duration,
              review_status: updated.review_status ?? previous.review_status,
              reject_reason: updated.reject_reason ?? previous.reject_reason,
            }
          : previous
      )
      void queryClient.invalidateQueries({ queryKey: tutorKeys.chapter(detail.chapter_id) })
      void queryClient.invalidateQueries({ queryKey: tutorKeys.courseChapters(detail.course_id) })
      onOpenChange(false)
    } catch (error) {
      const message = apiErrorMessage(error, '章节信息更新失败')
      form.setError('root', { message })
      toast.error(message)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className='sm:max-w-[520px]'>
        <DialogHeader>
          <DialogTitle>编辑章节信息</DialogTitle>
          <DialogDescription>修改章节标题、描述与预计时长。</DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form className='space-y-4' onSubmit={form.handleSubmit(onSubmit)} noValidate>
            <FormField
              control={form.control}
              name='title'
              render={({ field }) => (
                <FormItem>
                  <FormLabel>章节标题</FormLabel>
                  <FormControl>
                    <Input placeholder='请输入章节标题' maxLength={100} {...field} />
                  </FormControl>
                  <div className='flex items-center justify-between gap-2'>
                    <FormMessage />
                    <span className='ms-auto text-xs text-muted-foreground'>{titleLength}/100</span>
                  </div>
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name='description'
              render={({ field }) => (
                <FormItem>
                  <FormLabel>章节描述</FormLabel>
                  <FormControl>
                    <Textarea rows={3} placeholder='章节描述（可选）' {...field} />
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
                  <FormLabel>预计时长</FormLabel>
                  <div className='flex items-center gap-2'>
                    <FormControl>
                      <Input
                        type='number'
                        min={0}
                        max={9999}
                        value={field.value}
                        onChange={(event) => field.onChange(event.target.value === '' ? 0 : Number(event.target.value))}
                        onBlur={field.onBlur}
                        name={field.name}
                        ref={field.ref}
                      />
                    </FormControl>
                    <span className='shrink-0 text-sm text-muted-foreground'>分钟</span>
                  </div>
                  <FormMessage />
                </FormItem>
              )}
            />
            {rootError && (
              <p className='text-sm text-destructive' role='alert'>
                {rootError}
              </p>
            )}
            <DialogFooter>
              <Button type='button' variant='outline' onClick={() => onOpenChange(false)} disabled={submitting}>
                取消
              </Button>
              <Button type='submit' disabled={submitting}>
                {submitting && <Loader2 className='animate-spin' />} 保存
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  )
}
