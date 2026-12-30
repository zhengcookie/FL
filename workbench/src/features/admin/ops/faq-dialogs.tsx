import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Loader2 } from 'lucide-react'
import { apiErrorMessage } from '@/api/client'
import type {
  AdminFaqCategory,
  AdminFaqCategoryPayload,
  AdminFaqEntry,
  AdminFaqEntryPayload,
} from '@/api/faq'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'

const categorySchema = z.object({
  title: z.string().trim().min(1, '请输入分类名称'),
  sort_order: z.number().int().min(0, '排序不能小于 0'),
  enabled: z.boolean(),
})

type CategoryFormValues = z.infer<typeof categorySchema>

export function CategoryFormDialog({
  open,
  onOpenChange,
  category,
  onSubmit,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  category: AdminFaqCategory | null
  onSubmit: (payload: AdminFaqCategoryPayload) => Promise<void>
}) {
  const form = useForm<CategoryFormValues>({
    resolver: zodResolver(categorySchema),
    defaultValues: {
      title: category?.title ?? '',
      sort_order: category?.sort_order ?? 0,
      enabled: category?.enabled ?? true,
    },
  })
  const [serverError, setServerError] = useState<string | null>(null)
  const submitting = form.formState.isSubmitting

  async function submit(values: CategoryFormValues) {
    setServerError(null)
    try {
      await onSubmit({ ...values, ...(category ? { code: category.code } : {}) })
    } catch (error) {
      setServerError(apiErrorMessage(error, '保存失败'))
    }
  }

  return (
    <Dialog open={open} onOpenChange={(next) => { if (!submitting) onOpenChange(next) }}>
      <DialogContent className='sm:max-w-md'>
        <DialogHeader>
          <DialogTitle>{category ? '编辑分类' : '新建分类'}</DialogTitle>
          <DialogDescription>分类用于帮助中心条目的分组展示。</DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form className='space-y-4' onSubmit={form.handleSubmit(submit)} noValidate>
            <FormField
              control={form.control}
              name='title'
              render={({ field }) => (
                <FormItem>
                  <FormLabel>名称</FormLabel>
                  <FormControl>
                    <Input placeholder='如 账号与登录' {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name='sort_order'
              render={({ field }) => (
                <FormItem>
                  <FormLabel>排序（小的在前）</FormLabel>
                  <FormControl>
                    <Input
                      type='number'
                      min={0}
                      className='w-32'
                      name={field.name}
                      ref={field.ref}
                      onBlur={field.onBlur}
                      value={field.value}
                      onChange={(event) => field.onChange(event.target.value === '' ? 0 : Number(event.target.value))}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name='enabled'
              render={({ field }) => (
                <FormItem className='flex flex-row items-center gap-2 space-y-0'>
                  <FormControl>
                    <Checkbox checked={field.value} onCheckedChange={(checked) => field.onChange(checked === true)} />
                  </FormControl>
                  <FormLabel className='font-normal'>启用（停用后学员端不再展示该分类）</FormLabel>
                </FormItem>
              )}
            />
            {serverError && <p className='text-sm text-destructive' role='alert'>{serverError}</p>}
            <DialogFooter>
              <Button type='button' variant='outline' onClick={() => onOpenChange(false)} disabled={submitting}>取消</Button>
              <Button type='submit' disabled={submitting}>
                {submitting && <Loader2 className='animate-spin' />}保存
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  )
}

const entrySchema = z.object({
  category_id: z.number().int().positive('请先选择所属分类'),
  question: z.string().trim().min(1, '请输入问题').max(200, '问题不能超过 200 字'),
  answer: z.string().trim().min(1, '请输入答案').max(4000, '答案不能超过 4000 字'),
  sort_order: z.number().int().min(0, '排序不能小于 0'),
  published: z.boolean(),
})

type EntryFormValues = z.infer<typeof entrySchema>

export function EntryFormDialog({
  open,
  onOpenChange,
  entry,
  categories,
  defaultCategoryId,
  onSubmit,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  entry: AdminFaqEntry | null
  categories: AdminFaqCategory[]
  defaultCategoryId: number
  onSubmit: (payload: AdminFaqEntryPayload) => Promise<void>
}) {
  const form = useForm<EntryFormValues>({
    resolver: zodResolver(entrySchema),
    defaultValues: {
      category_id: entry?.category_id ?? defaultCategoryId,
      question: entry?.question ?? '',
      answer: entry?.answer ?? '',
      sort_order: entry?.sort_order ?? 0,
      published: entry?.published ?? true,
    },
  })
  const [serverError, setServerError] = useState<string | null>(null)
  const submitting = form.formState.isSubmitting

  async function submit(values: EntryFormValues) {
    setServerError(null)
    try {
      await onSubmit(values)
    } catch (error) {
      setServerError(apiErrorMessage(error, '保存失败'))
    }
  }

  return (
    <Dialog open={open} onOpenChange={(next) => { if (!submitting) onOpenChange(next) }}>
      <DialogContent className='sm:max-w-xl'>
        <DialogHeader>
          <DialogTitle>{entry ? '编辑条目' : '新建条目'}</DialogTitle>
          <DialogDescription>答案按纯文本展示，换行会原样保留。</DialogDescription>
        </DialogHeader>
        {categories.length === 0 && (
          <p className='rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive'>
            请先创建分类后再添加条目
          </p>
        )}
        <Form {...form}>
          <form className='space-y-4' onSubmit={form.handleSubmit(submit)} noValidate>
            <FormField
              control={form.control}
              name='category_id'
              render={({ field }) => (
                <FormItem>
                  <FormLabel>所属分类</FormLabel>
                  <Select
                    value={field.value > 0 ? String(field.value) : undefined}
                    onValueChange={(value) => field.onChange(Number(value))}
                  >
                    <FormControl>
                      <SelectTrigger className='w-full'>
                        <SelectValue placeholder='请选择分类' />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      <SelectGroup>
                        {categories.map((category) => (
                          <SelectItem key={category.id} value={String(category.id)}>{category.title}</SelectItem>
                        ))}
                      </SelectGroup>
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name='question'
              render={({ field }) => (
                <FormItem>
                  <FormLabel>问题</FormLabel>
                  <FormControl>
                    <Input maxLength={200} placeholder='学员会怎么问？' {...field} />
                  </FormControl>
                  <div className='flex items-center justify-between gap-2'>
                    <FormMessage />
                    <span className='ms-auto text-xs text-muted-foreground'>{field.value.length}/200</span>
                  </div>
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name='answer'
              render={({ field }) => (
                <FormItem>
                  <FormLabel>答案（纯文本，换行原样展示）</FormLabel>
                  <FormControl>
                    <Textarea rows={6} maxLength={4000} placeholder='请输入答案' {...field} />
                  </FormControl>
                  <div className='flex items-center justify-between gap-2'>
                    <FormMessage />
                    <span className='ms-auto text-xs text-muted-foreground'>{field.value.length}/4000</span>
                  </div>
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name='sort_order'
              render={({ field }) => (
                <FormItem>
                  <FormLabel>排序（小的在前）</FormLabel>
                  <FormControl>
                    <Input
                      type='number'
                      min={0}
                      className='w-32'
                      name={field.name}
                      ref={field.ref}
                      onBlur={field.onBlur}
                      value={field.value}
                      onChange={(event) => field.onChange(event.target.value === '' ? 0 : Number(event.target.value))}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name='published'
              render={({ field }) => (
                <FormItem className='flex flex-row items-center gap-2 space-y-0'>
                  <FormControl>
                    <Checkbox checked={field.value} onCheckedChange={(checked) => field.onChange(checked === true)} />
                  </FormControl>
                  <FormLabel className='font-normal'>发布（停用后学员端不可见）</FormLabel>
                </FormItem>
              )}
            />
            {serverError && <p className='text-sm text-destructive' role='alert'>{serverError}</p>}
            <DialogFooter>
              <Button type='button' variant='outline' onClick={() => onOpenChange(false)} disabled={submitting}>取消</Button>
              <Button type='submit' disabled={submitting}>
                {submitting && <Loader2 className='animate-spin' />}保存
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  )
}
