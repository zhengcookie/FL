import { useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useMutation } from '@tanstack/react-query'
import { MoreHorizontal, Plus } from 'lucide-react'
import { toast } from 'sonner'
import {
  trainingApi,
  type AdminTrainingCategoryDTO,
  type CertificateTemplate,
  type CertificateTemplatePayload,
} from '@/api/training'
import type { CredentialDict } from '@/api/credential'
import { apiErrorMessage } from '@/api/client'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { DataTable, type DataTableColumn } from '@/components/data-table'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'

const categorySchema = z.object({
  name: z.string().trim().min(1, '请输入分类名称').max(100, '名称不超过 100 个字符'),
  legacy_credential_id: z.string(),
  sort_order: z.number().min(0, '不能为负').max(9999, '不能超过 9999'),
  status: z.string(),
})

type CategoryValues = z.infer<typeof categorySchema>

export function CategoryDialog({
  open,
  onOpenChange,
  category,
  credentials,
  onSaved,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  category: AdminTrainingCategoryDTO | null
  credentials: CredentialDict[]
  onSaved: () => void
}) {
  const form = useForm<CategoryValues>({
    resolver: zodResolver(categorySchema),
    defaultValues: { name: '', legacy_credential_id: '', sort_order: 0, status: '1' },
  })

  useEffect(() => {
    if (!open) return
    form.reset({
      name: category?.name ?? '',
      legacy_credential_id: category?.legacy_credential_id != null ? String(category.legacy_credential_id) : '',
      sort_order: category?.sort_order ?? 0,
      status: String(category?.status ?? 1),
    })
  }, [open, category, form])

  const saveMutation = useMutation({
    mutationFn: async (variables: { id: number | null; values: CategoryValues }) => {
      const credentialId = variables.values.legacy_credential_id
      const payload = {
        name: variables.values.name.trim(),
        status: Number(variables.values.status),
        sort_order: variables.values.sort_order,
        ...(credentialId ? { legacy_credential_id: Number(credentialId) } : {}),
      }
      if (variables.id != null) await trainingApi.updateTrainingCategory(variables.id, payload)
      else await trainingApi.createTrainingCategory({ ...payload, legacy_credential_id: Number(credentialId) })
    },
    onSuccess: () => {
      toast.success(category ? '已更新' : '已创建')
      onOpenChange(false)
      onSaved()
    },
    onError: (error) => toast.error(apiErrorMessage(error, '保存分类失败')),
  })

  const nameValue = form.watch('name')
  const credentialValue = form.watch('legacy_credential_id')

  function submit(values: CategoryValues) {
    if (!category && !values.legacy_credential_id) {
      form.setError('legacy_credential_id', { message: '请选择映射证件' })
      return
    }
    saveMutation.mutate({ id: category?.id ?? null, values })
  }

  const credentialMissing =
    category?.legacy_credential_id != null &&
    !credentials.some((credential) => String(credential.id) === String(category.legacy_credential_id))

  return (
    <Dialog open={open} onOpenChange={(next) => { if (!saveMutation.isPending) onOpenChange(next) }}>
      <DialogContent className='sm:max-w-lg'>
        <DialogHeader>
          <DialogTitle>{category ? '编辑分类' : '新增分类'}</DialogTitle>
          <DialogDescription>课程分类映射到目标证件，供公开目录与题库分区使用。</DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(submit)} className='space-y-4' noValidate>
            <FormField
              control={form.control}
              name='name'
              render={({ field }) => (
                <FormItem>
                  <FormLabel>分类名称</FormLabel>
                  <FormControl>
                    <Input maxLength={100} {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name='legacy_credential_id'
              render={({ field }) => (
                <FormItem>
                  <FormLabel>映射证件</FormLabel>
                  <Select value={field.value} onValueChange={field.onChange}>
                    <FormControl>
                      <SelectTrigger className='w-full'>
                        <SelectValue placeholder='请选择证件' />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      <SelectGroup>
                        {credentialMissing && category?.legacy_credential_id != null && (
                          <SelectItem value={String(category.legacy_credential_id)}>
                            证件 #{category.legacy_credential_id}（不存在）
                          </SelectItem>
                        )}
                        {credentials.map((credential) => (
                          <SelectItem key={credential.id} value={String(credential.id)}>{credential.name}</SelectItem>
                        ))}
                      </SelectGroup>
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />
            <div className='grid gap-4 sm:grid-cols-2'>
              <FormField
                control={form.control}
                name='sort_order'
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>排序</FormLabel>
                    <FormControl>
                      <Input
                        type='number'
                        min={0}
                        value={Number.isFinite(field.value) ? field.value : 0}
                        onChange={(event) => field.onChange(event.target.value === '' ? 0 : Number(event.target.value))}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name='status'
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>状态</FormLabel>
                    <Select value={field.value} onValueChange={field.onChange}>
                      <FormControl>
                        <SelectTrigger className='w-full'><SelectValue /></SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectGroup>
                          <SelectItem value='1'>启用</SelectItem>
                          <SelectItem value='0'>停用</SelectItem>
                        </SelectGroup>
                      </SelectContent>
                    </Select>
                  </FormItem>
                )}
              />
            </div>
            <DialogFooter>
              <Button type='button' variant='outline' onClick={() => onOpenChange(false)} disabled={saveMutation.isPending}>
                取消
              </Button>
              <Button
                type='submit'
                disabled={!nameValue?.trim() || (!category && !credentialValue) || saveMutation.isPending}
              >
                {saveMutation.isPending ? '保存中…' : '保存'}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  )
}

const templateSchema = z.object({
  name: z.string().trim().min(1, '请输入模板名称').max(50, '名称不超过 50 个字符'),
  validity_days: z.number().min(1, '有效期至少 1 天').max(36500, '有效期不超过 36500 天'),
  description: z.string().max(300, '说明不超过 300 个字符'),
})

type TemplateValues = z.infer<typeof templateSchema>

export function CertificatesDialog({
  open,
  onOpenChange,
  templates,
  loading = false,
  error,
  retrying = false,
  onRetry,
  onChanged,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  templates: CertificateTemplate[]
  loading?: boolean
  error?: unknown
  retrying?: boolean
  onRetry?: () => void
  onChanged: () => void
}) {
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<CertificateTemplate | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<CertificateTemplate | null>(null)

  const form = useForm<TemplateValues>({
    resolver: zodResolver(templateSchema),
    defaultValues: { name: '', validity_days: 365, description: '' },
  })

  const [prevOpen, setPrevOpen] = useState(open)
  if (prevOpen !== open) {
    setPrevOpen(open)
    if (!open) {
      setFormOpen(false)
      setDeleteTarget(null)
    }
  }

  function openTemplateForm(template?: CertificateTemplate | null) {
    setEditing(template ?? null)
    form.reset({
      name: template?.name ?? '',
      validity_days: template?.validity_days ?? 365,
      description: template?.description ?? '',
    })
    setFormOpen(true)
  }

  const saveMutation = useMutation({
    mutationFn: async (variables: { id: number | null; values: TemplateValues }) => {
      const payload: CertificateTemplatePayload = {
        name: variables.values.name.trim(),
        validity_days: variables.values.validity_days,
        description: variables.values.description,
      }
      if (variables.id != null) await trainingApi.updateCertificateTemplate(variables.id, payload)
      else await trainingApi.createCertificateTemplate(payload)
    },
    onSuccess: () => {
      toast.success(editing ? '已更新' : '已创建')
      setFormOpen(false)
      onChanged()
    },
    onError: (error) => toast.error(apiErrorMessage(error, '保存模板失败')),
  })

  const deleteMutation = useMutation({
    mutationFn: (id: number) => trainingApi.deleteCertificateTemplate(id),
    onSuccess: () => {
      toast.success('已删除')
      setDeleteTarget(null)
      onChanged()
    },
    onError: (error) => toast.error(apiErrorMessage(error, '删除模板失败')),
  })

  const columns: DataTableColumn<CertificateTemplate>[] = [
    { id: 'id', header: 'ID', cell: (row) => row.id, className: 'w-14 text-center' },
    { id: 'name', header: '模板名称', cell: (row) => <span className='font-medium'>{row.name}</span> },
    { id: 'code', header: '编码', cell: (row) => row.code || '—', className: 'text-muted-foreground' },
    {
      id: 'validity',
      header: '默认有效期(天)',
      cell: (row) => row.validity_days ?? '—',
      className: 'text-center',
    },
    { id: 'description', header: '说明', cell: (row) => row.description || '—', className: 'max-w-[220px] truncate' },
    {
      id: 'actions',
      header: '操作',
      className: 'w-16 text-center',
      cell: (row) => (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant='ghost' size='icon' className='size-8' aria-label='证书模板操作'>
              <MoreHorizontal />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align='end'>
            <DropdownMenuItem onSelect={() => openTemplateForm(row)}>编辑</DropdownMenuItem>
            <DropdownMenuItem variant='destructive' onSelect={() => setDeleteTarget(row)}>删除</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      ),
    },
  ]

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className='max-h-[90vh] overflow-y-auto sm:max-w-3xl'>
          <DialogHeader>
            <DialogTitle>证书模板管理</DialogTitle>
            <DialogDescription>维护培训证书模板及其默认有效期。</DialogDescription>
          </DialogHeader>
          <div>
            <Button type='button' size='sm' onClick={() => openTemplateForm()}>
              <Plus data-icon='inline-start' /> 新增模板
            </Button>
          </div>
          <DataTable
            rows={templates}
            columns={columns}
            getRowKey={(row) => row.id}
            loading={loading}
            error={error}
            retrying={retrying}
            onRetry={onRetry}
            errorTitle='证书模板加载失败'
            errorDescription='请稍后重试。'
            emptyTitle='暂无证书模板'
          />
          <DialogFooter>
            <Button type='button' variant='outline' onClick={() => onOpenChange(false)}>关闭</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={formOpen} onOpenChange={(next) => { if (!saveMutation.isPending) setFormOpen(next) }}>
        <DialogContent className='sm:max-w-lg'>
          <DialogHeader>
            <DialogTitle>{editing ? '编辑模板' : '新增模板'}</DialogTitle>
            <DialogDescription>模板编码由后端自动生成。</DialogDescription>
          </DialogHeader>
          <Form {...form}>
            <form onSubmit={form.handleSubmit((values) => saveMutation.mutate({ id: editing?.id ?? null, values }))} className='space-y-4' noValidate>
              <FormField
                control={form.control}
                name='name'
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>模板名称</FormLabel>
                    <FormControl>
                      <Input placeholder='如：叉车维修技能培训合格证书' maxLength={50} {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name='validity_days'
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>有效期(天)</FormLabel>
                    <FormControl>
                      <Input
                        type='number'
                        min={1}
                        max={36500}
                        value={Number.isFinite(field.value) ? field.value : 365}
                        onChange={(event) => field.onChange(event.target.value === '' ? 0 : Number(event.target.value))}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name='description'
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>说明</FormLabel>
                    <FormControl>
                      <Textarea rows={3} maxLength={300} {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <DialogFooter>
                <Button type='button' variant='outline' onClick={() => setFormOpen(false)} disabled={saveMutation.isPending}>
                  取消
                </Button>
                <Button type='submit' disabled={saveMutation.isPending}>
                  {saveMutation.isPending ? '保存中…' : '保存'}
                </Button>
              </DialogFooter>
            </form>
          </Form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={deleteTarget !== null}
        onOpenChange={(next) => { if (!next && !deleteMutation.isPending) setDeleteTarget(null) }}
        title='删除模板'
        desc='确定删除该证书模板？'
        confirmText='删除'
        destructive
        isLoading={deleteMutation.isPending}
        handleConfirm={() => { if (deleteTarget) deleteMutation.mutate(deleteTarget.id) }}
      />
    </>
  )
}