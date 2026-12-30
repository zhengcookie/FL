import { useEffect, useMemo, useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { MoreHorizontal, Plus } from 'lucide-react'
import { toast } from 'sonner'
import { credentialApi, type CredentialDict, type CredentialPayload } from '@/api/credential'
import { apiErrorMessage } from '@/api/client'
import { useListState } from '@/hooks/use-list-state'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { DataTable, type DataTableColumn } from '@/components/data-table'
import { Page, PageHeader } from '@/components/page'
import { StatusBadge } from '@/components/status-badge'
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
import { Switch } from '@/components/ui/switch'
import { Textarea } from '@/components/ui/textarea'

const credentialSchema = z
  .object({
    name: z.string().trim().min(1, '请输入名称').max(100, '名称不超过 100 个字符'),
    category: z.string().refine(
      (value): boolean => value === 'special_operation' || value === 'skill_level',
      '请选择类别'
    ),
    level: z.string(),
    description: z.string().max(200, '描述不超过 200 个字符'),
    sort_order: z.number().min(0, '不能为负').max(999, '不能超过 999'),
    status: z.boolean(),
  })
  .superRefine((values, ctx) => {
    if (values.category === 'skill_level' && (values.level === '' || values.level === '0')) {
      ctx.addIssue({ code: 'custom', path: ['level'], message: '请选择技能等级' })
    }
  })

type CredentialValues = z.infer<typeof credentialSchema>

const LEVEL_OPTIONS = [
  { value: '5', label: '五级/初级工' },
  { value: '4', label: '四级/中级工' },
  { value: '3', label: '三级/高级工' },
  { value: '2', label: '二级/技师' },
  { value: '1', label: '一级/高级技师' },
]

export function CredentialsPage() {
  const queryClient = useQueryClient()
  const { get, setParams } = useListState()
  const categoryFilter = get('category')
  const keywordParam = get('keyword')
  const [keywordInput, setKeywordInput] = useState(keywordParam)
  const [syncedKeyword, setSyncedKeyword] = useState(keywordParam)
  if (syncedKeyword !== keywordParam) {
    setSyncedKeyword(keywordParam)
    setKeywordInput(keywordParam)
  }
  const [dialogOpen, setDialogOpen] = useState(false)
  const [editing, setEditing] = useState<CredentialDict | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<CredentialDict | null>(null)

  const form = useForm<CredentialValues>({
    resolver: zodResolver(credentialSchema),
    defaultValues: {
      name: '',
      category: '',
      level: '',
      description: '',
      sort_order: 0,
      status: true,
    },
  })

  useEffect(() => {
    const timer = setTimeout(() => {
      if (keywordInput.trim() !== keywordParam) {
        setParams({ keyword: keywordInput.trim() || null })
      }
    }, 300)
    return () => clearTimeout(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [keywordInput, keywordParam])

  const credentialsQuery = useQuery({
    queryKey: ['admin', 'credentials'],
    queryFn: () => credentialApi.listAdminCredentials(),
  })
  const credentials = useMemo(() => credentialsQuery.data?.credentials ?? [], [credentialsQuery.data])

  const filtered = useMemo(() => {
    return credentials.filter((credential) => {
      if (categoryFilter && credential.category !== categoryFilter) return false
      if (keywordParam) {
        const keyword = keywordParam.toLowerCase()
        if (
          !credential.code.toLowerCase().includes(keyword) &&
          !credential.name.toLowerCase().includes(keyword)
        ) {
          return false
        }
      }
      return true
    })
  }, [credentials, categoryFilter, keywordParam])

  function openDialog(row?: CredentialDict) {
    setEditing(row ?? null)
    form.reset({
      name: row?.name ?? '',
      category: row?.category === 'special_operation' || row?.category === 'skill_level' ? row.category : '',
      level: row?.level != null ? String(row.level) : '',
      description: row?.description ?? '',
      sort_order: row?.sort_order ?? (row ? 0 : credentials.length + 1),
      status: (row?.status ?? 1) === 1,
    })
    setDialogOpen(true)
  }

  const saveMutation = useMutation({
    mutationFn: async (variables: { id: number | null; values: CredentialValues }) => {
      const payload: CredentialPayload = {
        name: variables.values.name.trim(),
        category: variables.values.category as CredentialPayload['category'],
        description: variables.values.description,
        sort_order: variables.values.sort_order,
        status: variables.values.status ? 1 : 0,
      }
      if (variables.values.category === 'skill_level') payload.level = Number(variables.values.level)
      if (variables.id != null) await credentialApi.updateCredential(variables.id, payload)
      else await credentialApi.createCredential(payload)
    },
    onSuccess: (_, variables) => {
      toast.success(variables.id != null ? '已更新' : '已创建')
      setDialogOpen(false)
      void queryClient.invalidateQueries({ queryKey: ['admin', 'credentials'] })
    },
    onError: (error) => toast.error(apiErrorMessage(error, '保存证件失败')),
  })

  const deleteMutation = useMutation({
    mutationFn: (id: number) => credentialApi.deleteCredential(id),
    onSuccess: () => {
      toast.success('已删除')
      setDeleteTarget(null)
      void queryClient.invalidateQueries({ queryKey: ['admin', 'credentials'] })
    },
    onError: (error) => toast.error(apiErrorMessage(error, '删除证件失败')),
  })

  const watchedCategory = form.watch('category')

  const columns: DataTableColumn<CredentialDict>[] = [
    {
      id: 'category',
      header: '类别',
      cell: (row) => (
        <StatusBadge
          label={row.category === 'special_operation' ? '特种作业' : `技能等级 L${row.level ?? ''}`}
          tone={row.category === 'special_operation' ? 'info' : 'success'}
        />
      ),
    },
    { id: 'name', header: '证件名称', cell: (row) => <span className='font-medium'>{row.name}</span> },
    { id: 'code', header: '编码', cell: (row) => row.code || '—', className: 'text-muted-foreground' },
    {
      id: 'description',
      header: '描述',
      cell: (row) => <span className='line-clamp-1'>{row.description || '—'}</span>,
    },
    {
      id: 'status',
      header: '状态',
      className: 'w-20 text-center',
      cell: (row) => (
        <StatusBadge label={row.status === 1 ? '启用' : '停用'} tone={row.status === 1 ? 'success' : 'info'} />
      ),
    },
    {
      id: 'actions',
      header: '操作',
      className: 'w-16 text-center',
      cell: (row) => (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant='ghost' size='icon' className='size-8' aria-label='证件操作'>
              <MoreHorizontal />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align='end'>
            <DropdownMenuItem onSelect={() => openDialog(row)}>编辑</DropdownMenuItem>
            <DropdownMenuItem variant='destructive' onSelect={() => setDeleteTarget(row)}>删除</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      ),
    },
  ]

  return (
    <Page>
      <PageHeader
        title='证件管理'
        actions={
          <Button type='button' onClick={() => openDialog()}>
            <Plus data-icon='inline-start' /> 新增证件
          </Button>
        }
      />

      <div className='flex flex-wrap items-center gap-2'>
        <Select
          value={categoryFilter || 'all'}
          onValueChange={(value) => setParams({ category: value === 'all' ? null : value })}
        >
          <SelectTrigger className='w-40'><SelectValue placeholder='类别' /></SelectTrigger>
          <SelectContent>
            <SelectGroup>
              <SelectItem value='all'>全部类别</SelectItem>
              <SelectItem value='special_operation'>特种作业</SelectItem>
              <SelectItem value='skill_level'>技能等级</SelectItem>
            </SelectGroup>
          </SelectContent>
        </Select>
        <Input
          value={keywordInput}
          onChange={(event) => setKeywordInput(event.target.value)}
          placeholder='搜索编码/名称'
          className='w-full sm:w-60'
        />
      </div>

      <DataTable
        rows={filtered}
        columns={columns}
        getRowKey={(row) => row.id}
        loading={credentialsQuery.isPending}
        error={credentialsQuery.error}
        retrying={credentialsQuery.isFetching}
        onRetry={() => void credentialsQuery.refetch()}
        errorTitle='证件加载失败'
        errorDescription='网络或服务端异常，可重试'
        emptyTitle='暂无证件'
      />

      <Dialog open={dialogOpen} onOpenChange={(next) => { if (!saveMutation.isPending) setDialogOpen(next) }}>
        <DialogContent className='max-h-[90vh] overflow-y-auto sm:max-w-lg'>
          <DialogHeader>
            <DialogTitle>{editing ? '编辑证件' : '新增证件'}</DialogTitle>
            <DialogDescription>证件编码由后端在创建时自动生成。</DialogDescription>
          </DialogHeader>
          <Form {...form}>
            <form
              onSubmit={form.handleSubmit((values) => saveMutation.mutate({ id: editing?.id ?? null, values }))}
              className='space-y-4'
              noValidate
            >
              <FormField
                control={form.control}
                name='name'
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>名称</FormLabel>
                    <FormControl>
                      <Input placeholder='如 叉车司机N1证' {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name='category'
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>类别</FormLabel>
                    <Select value={field.value} onValueChange={field.onChange}>
                      <FormControl>
                        <SelectTrigger className='w-full'>
                          <SelectValue placeholder='选择类别' />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectGroup>
                          <SelectItem value='special_operation'>特种作业上岗证</SelectItem>
                          <SelectItem value='skill_level'>职业技能等级</SelectItem>
                        </SelectGroup>
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
              {watchedCategory === 'skill_level' && (
                <FormField
                  control={form.control}
                  name='level'
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>等级</FormLabel>
                      <Select value={field.value} onValueChange={field.onChange}>
                        <FormControl>
                          <SelectTrigger className='w-full'>
                            <SelectValue placeholder='选择等级 1-5' />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          <SelectGroup>
                            {LEVEL_OPTIONS.map((option) => (
                              <SelectItem key={option.value} value={option.value}>{option.label}</SelectItem>
                            ))}
                          </SelectGroup>
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              )}
              <FormField
                control={form.control}
                name='description'
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>描述</FormLabel>
                    <FormControl>
                      <Textarea rows={2} placeholder='可选' {...field} />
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
                    <FormLabel>排序</FormLabel>
                    <FormControl>
                      <Input
                        type='number'
                        min={0}
                        max={999}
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
                  <FormItem className='flex flex-row items-center gap-3 space-y-0'>
                    <FormLabel>状态</FormLabel>
                    <FormControl>
                      <Switch checked={field.value} onCheckedChange={field.onChange} />
                    </FormControl>
                    <span className='text-sm text-muted-foreground'>{field.value ? '启用' : '停用'}</span>
                  </FormItem>
                )}
              />
              <DialogFooter>
                <Button type='button' variant='outline' onClick={() => setDialogOpen(false)} disabled={saveMutation.isPending}>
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
        title='删除证件'
        desc='确定删除该证件？删除后引用它的课程会失去关联。'
        confirmText='删除'
        destructive
        isLoading={deleteMutation.isPending}
        handleConfirm={() => { if (deleteTarget) deleteMutation.mutate(deleteTarget.id) }}
      />
    </Page>
  )
}
