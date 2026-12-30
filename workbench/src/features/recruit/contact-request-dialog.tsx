import { useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import { apiErrorMessage } from '@/api/client'
import { recruitApi } from '@/api/recruit'
import { Button } from '@/components/ui/button'
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog'
import {
  Form, FormControl, FormField, FormItem, FormLabel, FormMessage,
} from '@/components/ui/form'
import { Textarea } from '@/components/ui/textarea'
import { recruitKeys } from './api'

const schema = z.object({
  message: z.string().trim().min(1, '附言不能为空').max(200, '附言不能超过200字'),
})

type FormValues = z.infer<typeof schema>

export function ContactRequestDialog({
  open,
  onOpenChange,
  studentUserId,
  resumeId,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  studentUserId: number
  resumeId: string
}) {
  const queryClient = useQueryClient()
  const [serverError, setServerError] = useState<string | null>(null)
  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { message: '' },
  })

  useEffect(() => {
    if (!open) return
    setServerError(null)
    form.reset({ message: '' })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])

  const mutation = useMutation({
    mutationFn: (message: string) =>
      recruitApi.createContactRequest({ student_user_id: studentUserId, message }),
    onSuccess: () => {
      toast.success('申请已提交，等待学员处理')
      setServerError(null)
      form.reset({ message: '' })
      onOpenChange(false)
      void queryClient.invalidateQueries({ queryKey: recruitKeys.resume(resumeId) })
      void queryClient.invalidateQueries({ queryKey: recruitKeys.requests })
      void queryClient.invalidateQueries({ queryKey: recruitKeys.dashboard })
      void queryClient.invalidateQueries({ queryKey: recruitKeys.contact(studentUserId) })
    },
    onError: (error) => {
      const message = apiErrorMessage(error, '提交失败')
      setServerError(message)
      toast.error(message)
    },
  })

  function handleOpenChange(next: boolean) {
    if (mutation.isPending) return
    onOpenChange(next)
  }

  const messageLength = form.watch('message').length

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className='sm:max-w-md'>
        <DialogHeader>
          <DialogTitle>申请交换联系方式</DialogTitle>
          <DialogDescription>提交后由学员处理，同意后即可查看联系方式。</DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form
            id='contact-request-form'
            className='grid gap-4'
            onSubmit={form.handleSubmit((values) => {
              setServerError(null)
              mutation.mutate(values.message.trim())
            })}
            noValidate
          >
            {serverError && (
              <div className='rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive' role='alert'>
                {serverError}
              </div>
            )}
            <FormField
              control={form.control}
              name='message'
              render={({ field }) => (
                <FormItem>
                  <FormLabel>附言</FormLabel>
                  <FormControl>
                    <Textarea
                      rows={3}
                      maxLength={200}
                      placeholder='请填写申请附言（1-200字）'
                      {...field}
                    />
                  </FormControl>
                  <div className='text-right text-xs text-muted-foreground'>{messageLength}/200</div>
                  <FormMessage />
                </FormItem>
              )}
            />
          </form>
        </Form>
        <DialogFooter>
          <Button type='button' variant='outline' onClick={() => handleOpenChange(false)} disabled={mutation.isPending}>
            取消
          </Button>
          <Button type='submit' form='contact-request-form' disabled={mutation.isPending}>
            {mutation.isPending && <Loader2 className='animate-spin' />}
            提交申请
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
