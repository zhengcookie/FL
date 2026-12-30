import { useEffect } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { apiErrorMessage } from '@/api/client'
import { trainingApi, type QuestionTag } from '@/api/training'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form'

const schema = z.object({
  name: z.string().trim().min(1, '请输入标签名').max(30, '标签名最多 30 个字符')
})

type TagValues = z.infer<typeof schema>

export function TagFormDialog({
  open,
  tag,
  onOpenChange
}: {
  open: boolean
  tag: QuestionTag | null
  onOpenChange: (open: boolean) => void
}) {
  const queryClient = useQueryClient()
  const form = useForm<TagValues>({
    resolver: zodResolver(schema),
    defaultValues: { name: tag?.name ?? '' }
  })

  useEffect(() => {
    if (open) form.reset({ name: tag?.name ?? '' })
  }, [open, tag, form])

  const mutation = useMutation({
    mutationFn: async (values: TagValues) => {
      if (tag) return trainingApi.updateQuestionTag(tag.id, { name: values.name })
      return trainingApi.createQuestionTag({ name: values.name })
    },
    onSuccess: () => {
      toast.success(tag ? '标签已更新' : '标签已创建')
      void queryClient.invalidateQueries({ queryKey: ['tutor-materials', 'question-tags'] })
      void queryClient.invalidateQueries({ queryKey: ['tutor-materials', 'public-tags'] })
      void queryClient.invalidateQueries({ queryKey: ['tutor-materials', 'question-tags-questions'] })
      onOpenChange(false)
    },
    onError: (error) => toast.error(apiErrorMessage(error, '保存标签失败'))
  })

  const nameValue = form.watch('name')

  return (
    <Dialog open={open} onOpenChange={(next) => { if (!mutation.isPending) onOpenChange(next) }}>
      <DialogContent className='sm:max-w-[420px]'>
        <DialogHeader>
          <DialogTitle>{tag ? '编辑标签' : '新增标签'}</DialogTitle>
          <DialogDescription>标签用于题目考点归类与筛选。</DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit((values) => mutation.mutate(values))} className='flex flex-col gap-4'>
            <FormField
              control={form.control}
              name='name'
              render={({ field }) => (
                <FormItem>
                  <FormLabel>标签名 <span className='text-destructive'>*</span></FormLabel>
                  <FormControl>
                    <Input
                      {...field}
                      maxLength={30}
                      placeholder='如：法规、结构、液压、电气、制动、故障诊断、应急'
                      autoComplete='off'
                    />
                  </FormControl>
                  <div className='flex items-center justify-between gap-2'>
                    <FormMessage />
                    <span className='ms-auto text-xs text-muted-foreground'>{(nameValue ?? '').length}/30</span>
                  </div>
                </FormItem>
              )}
            />
            <DialogFooter>
              <Button type='button' variant='outline' disabled={mutation.isPending} onClick={() => onOpenChange(false)}>取消</Button>
              <Button type='submit' disabled={mutation.isPending}>{mutation.isPending ? '保存中…' : '保存'}</Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  )
}