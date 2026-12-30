import { useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import { apiErrorMessage } from '@/api/client'
import { jobApi, type JobPosting, type JobPostingInput } from '@/api/job'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog'
import {
  Form, FormControl, FormField, FormItem, FormLabel, FormMessage,
} from '@/components/ui/form'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { recruitKeys } from './api'
import { useRecruitCredentialOptions, useRecruitPositionOptions } from './use-recruit-meta'

function isOptionalAmount(value: string): boolean {
  return value === '' || /^\d+$/.test(value)
}

const jobFormSchema = z.object({
  title: z.string().trim().min(1, '职位名不能为空').max(100, '职位名不能超过 100 字'),
  position_id: z.string().min(1, '请选择岗位'),
  region: z.string().trim().max(100, '地区不能超过 100 字'),
  salary_min: z.string().trim().refine(isOptionalAmount, '请输入非负整数'),
  salary_max: z.string().trim().refine(isOptionalAmount, '请输入非负整数'),
  salary_text: z.string().trim(),
  experience_req: z.string().trim().max(100, '经验要求不能超过 100 字'),
  description: z.string().max(5000, '职位描述不能超过 5000 字'),
  required_credential_ids: z.array(z.number()),
})

type JobFormValues = z.infer<typeof jobFormSchema>

function emptyJobFormValues(): JobFormValues {
  return {
    title: '',
    position_id: '',
    region: '',
    salary_min: '',
    salary_max: '',
    salary_text: '',
    experience_req: '',
    description: '',
    required_credential_ids: [],
  }
}

function toFormValues(item: JobPosting): JobFormValues {
  return {
    title: item.title ?? '',
    position_id: item.position_id != null ? String(item.position_id) : '',
    region: item.region ?? '',
    salary_min: item.salary_min != null ? String(item.salary_min) : '',
    salary_max: item.salary_max != null ? String(item.salary_max) : '',
    salary_text: item.salary_text ?? '',
    experience_req: item.experience_req ?? '',
    description: item.description ?? '',
    // 回显已选证件：DTO 恒发 required_credentials（空集是 []，不是缺席）
    required_credential_ids: (item.required_credentials ?? []).map((c) => c.credential_id),
  }
}

function toPayload(values: JobFormValues): JobPostingInput {
  const parseAmount = (value: string): number | null =>
    value.trim() === '' ? null : Number(value.trim())
  return {
    title: values.title.trim(),
    position_id: Number(values.position_id),
    region: values.region.trim(),
    salary_min: parseAmount(values.salary_min),
    salary_max: parseAmount(values.salary_max),
    salary_text: values.salary_text.trim(),
    experience_req: values.experience_req.trim(),
    description: values.description,
    required_credential_ids: values.required_credential_ids,
  }
}

export function JobFormDialog({
  open,
  onOpenChange,
  item,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  item: JobPosting | null
}) {
  const queryClient = useQueryClient()
  const [serverError, setServerError] = useState<string | null>(null)
  const positionsQuery = useRecruitPositionOptions()
  const credentialsQuery = useRecruitCredentialOptions()
  const positions = positionsQuery.data?.positions ?? []
  const credentials = credentialsQuery.data?.credentials ?? []

  const form = useForm<JobFormValues>({
    resolver: zodResolver(jobFormSchema),
    defaultValues: emptyJobFormValues(),
  })

  useEffect(() => {
    if (!open) return
    setServerError(null)
    form.reset(item ? toFormValues(item) : emptyJobFormValues())
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, item])

  const mutation = useMutation({
    mutationFn: (values: JobFormValues) => {
      const payload = toPayload(values)
      return item ? jobApi.updateJob(item.id, payload) : jobApi.createJob(payload)
    },
    onSuccess: () => {
      toast.success(item ? '职位已更新' : '职位发布成功')
      void queryClient.invalidateQueries({ queryKey: recruitKeys.jobs })
      void queryClient.invalidateQueries({ queryKey: recruitKeys.dashboard })
      onOpenChange(false)
    },
    onError: (error) => {
      const message = apiErrorMessage(error, '保存失败')
      setServerError(message)
      toast.error(message)
    },
  })

  function handleOpenChange(next: boolean) {
    if (mutation.isPending) return
    onOpenChange(next)
  }

  const descriptionLength = form.watch('description').length

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className='max-h-[90vh] overflow-y-auto sm:max-w-[560px]'>
        <DialogHeader>
          <DialogTitle>{item ? '编辑职位' : '发布职位'}</DialogTitle>
          <DialogDescription>
            {item ? '修改职位信息后保存，学员端将同步看到更新。' : '填写职位信息并发布，学员可在职位列表中找到它。'}
          </DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form
            id='job-form'
            className='grid gap-4'
            onSubmit={form.handleSubmit((values) => {
              setServerError(null)
              mutation.mutate(values)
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
              name='title'
              render={({ field }) => (
                <FormItem>
                  <FormLabel>职位名</FormLabel>
                  <FormControl>
                    <Input maxLength={100} placeholder='如：叉车维修技师' {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name='position_id'
              render={({ field }) => (
                <FormItem>
                  <FormLabel>岗位</FormLabel>
                  <Select value={field.value} onValueChange={field.onChange} disabled={positionsQuery.isPending}>
                    <FormControl>
                      <SelectTrigger className='w-full'>
                        <SelectValue placeholder='选择岗位' />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      <SelectGroup>
                        {positions.map((position) => (
                          <SelectItem key={position.position_id} value={String(position.position_id)}>
                            {position.name}
                          </SelectItem>
                        ))}
                      </SelectGroup>
                    </SelectContent>
                  </Select>
                  {positionsQuery.isError && (
                    <p className='text-xs text-destructive'>
                      岗位选项加载失败
                      <button type='button' className='ml-1 underline' onClick={() => void positionsQuery.refetch()}>重试</button>
                    </p>
                  )}
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name='region'
              render={({ field }) => (
                <FormItem>
                  <FormLabel>地区</FormLabel>
                  <FormControl>
                    <Input maxLength={100} placeholder='如：江苏苏州' {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <div className='grid gap-2'>
              <Label>薪资</Label>
              <div className='flex flex-wrap items-center gap-2'>
                <FormField
                  control={form.control}
                  name='salary_min'
                  render={({ field }) => (
                    <FormItem className='w-24 gap-1'>
                      <FormControl>
                        <Input type='number' min={0} placeholder='下限' {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <span className='text-muted-foreground'>-</span>
                <FormField
                  control={form.control}
                  name='salary_max'
                  render={({ field }) => (
                    <FormItem className='w-24 gap-1'>
                      <FormControl>
                        <Input type='number' min={0} placeholder='上限' {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name='salary_text'
                  render={({ field }) => (
                    <FormItem className='min-w-32 flex-1 gap-1'>
                      <FormControl>
                        <Input placeholder='如：6-9K / 面议' {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
            </div>
            <FormField
              control={form.control}
              name='experience_req'
              render={({ field }) => (
                <FormItem>
                  <FormLabel>经验要求</FormLabel>
                  <FormControl>
                    <Input maxLength={100} placeholder='如：2年' {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name='required_credential_ids'
              render={({ field }) => (
                <FormItem>
                  <FormLabel>需持证件</FormLabel>
                  {credentialsQuery.isPending ? (
                    <p className='text-xs text-muted-foreground'>证件选项加载中…</p>
                  ) : credentialsQuery.isError ? (
                    <p className='text-xs text-destructive'>
                      证件选项加载失败
                      <button type='button' className='ml-1 underline' onClick={() => void credentialsQuery.refetch()}>重试</button>
                    </p>
                  ) : credentials.length === 0 ? (
                    <p className='text-xs text-muted-foreground'>暂无可选证件</p>
                  ) : (
                    <div className='flex flex-wrap gap-x-4 gap-y-2'>
                      {credentials.map((credential) => (
                        <Label key={credential.id} htmlFor={`job-credential-${credential.id}`} className='flex items-center gap-2 font-normal'>
                          <Checkbox
                            id={`job-credential-${credential.id}`}
                            checked={field.value.includes(credential.id)}
                            onCheckedChange={(checked) => {
                              field.onChange(
                                checked === true
                                  ? [...field.value, credential.id]
                                  : field.value.filter((id) => id !== credential.id),
                              )
                            }}
                          />
                          {credential.name}
                        </Label>
                      ))}
                    </div>
                  )}
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name='description'
              render={({ field }) => (
                <FormItem>
                  <FormLabel>职位描述</FormLabel>
                  <FormControl>
                    <Textarea rows={4} maxLength={5000} {...field} />
                  </FormControl>
                  <div className='text-right text-xs text-muted-foreground'>{descriptionLength}/5000</div>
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
          <Button type='submit' form='job-form' disabled={mutation.isPending}>
            {mutation.isPending && <Loader2 className='animate-spin' />}
            保存
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
