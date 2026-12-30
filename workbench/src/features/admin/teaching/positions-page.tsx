import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { MoreHorizontal, Plus } from 'lucide-react'
import { toast } from 'sonner'
import { positionApi, type PositionDict } from '@/api/position'
import { apiErrorMessage } from '@/api/client'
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
import { Switch } from '@/components/ui/switch'
import { Textarea } from '@/components/ui/textarea'

const positionSchema = z.object({
  name: z.string().trim().min(1, '请输入岗位名称').max(50, '岗位名称不超过 50 个字符'),
  description: z.string().max(200, '描述不超过 200 个字符'),
  status: z.boolean(),
})

type PositionValues = z.infer<typeof positionSchema>

export function PositionsPage() {
  const queryClient = useQueryClient()
  const [dialogOpen, setDialogOpen] = useState(false)
  const [editing, setEditing] = useState<PositionDict | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<PositionDict | null>(null)

  const form = useForm<PositionValues>({
    resolver: zodResolver(positionSchema),
    defaultValues: { name: '', description: '', status: true },
  })

  const positionsQuery = useQuery({
    queryKey: ['admin', 'positions'],
    queryFn: () => positionApi.listAdmin({ silent: true }),
  })
  const positions = positionsQuery.data?.positions ?? []

  function openDialog(item?: PositionDict) {
    setEditing(item ?? null)
    form.reset({
      name: item?.name ?? '',
      description: item?.description ?? '',
      status: (item?.status ?? 1) === 1,
    })
    setDialogOpen(true)
  }

  const saveMutation = useMutation({
    mutationFn: async (variables: { id: number | null; values: PositionValues }) => {
      const payload = {
        name: variables.values.name.trim(),
        description: variables.values.description,
        status: variables.values.status ? 1 : 0,
      }
      if (variables.id != null) await positionApi.update(variables.id, payload)
      else await positionApi.create(payload)
    },
    onSuccess: (_, variables) => {
      toast.success(variables.id != null ? '岗位已更新' : '岗位创建成功')
      setDialogOpen(false)
      void queryClient.invalidateQueries({ queryKey: ['admin', 'positions'] })
    },
    onError: (error) => toast.error(apiErrorMessage(error, '保存失败')),
  })

  const deleteMutation = useMutation({
    mutationFn: (id: number) => positionApi.remove(id),
    onSuccess: () => {
      toast.success('岗位已删除')
      setDeleteTarget(null)
      void queryClient.invalidateQueries({ queryKey: ['admin', 'positions'] })
    },
    onError: (error) => toast.error(apiErrorMessage(error, '删除失败')),
  })

  const columns: DataTableColumn<PositionDict>[] = [
    { id: 'id', header: 'ID', cell: (row) => row.position_id, className: 'w-16 text-center' },
    { id: 'name', header: '岗位名称', cell: (row) => <span className='font-medium'>{row.name}</span> },
    { id: 'code', header: '编码', cell: (row) => row.code || '—', className: 'text-muted-foreground' },
    {
      id: 'description',
      header: '描述',
      cell: (row) => <span className='line-clamp-1'>{row.description || '—'}</span>,
    },
    { id: 'sort', header: '排序', cell: (row) => row.sort_order, className: 'w-16 text-center' },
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
            <Button variant='ghost' size='icon' className='size-8' aria-label='岗位操作'>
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
        title='岗位管理'
        actions={
          <Button type='button' onClick={() => openDialog()}>
            <Plus data-icon='inline-start' /> 新增岗位
          </Button>
        }
      />

      <DataTable
        rows={positions}
        columns={columns}
        getRowKey={(row) => row.position_id}
        loading={positionsQuery.isPending}
        error={positionsQuery.error}
        retrying={positionsQuery.isFetching}
        onRetry={() => void positionsQuery.refetch()}
        errorTitle='岗位加载失败'
        errorDescription='网络或服务端异常，可重试'
        emptyTitle='暂无岗位'
      />

      <Dialog open={dialogOpen} onOpenChange={(next) => { if (!saveMutation.isPending) setDialogOpen(next) }}>
        <DialogContent className='sm:max-w-lg'>
          <DialogHeader>
            <DialogTitle>{editing ? '编辑岗位' : '新增岗位'}</DialogTitle>
            <DialogDescription>岗位编码由后端在创建时自动生成。</DialogDescription>
          </DialogHeader>
          <Form {...form}>
            <form
              onSubmit={form.handleSubmit((values) => saveMutation.mutate({ id: editing?.position_id ?? null, values }))}
              className='space-y-4'
              noValidate
            >
              <FormField
                control={form.control}
                name='name'
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>岗位名称</FormLabel>
                    <FormControl>
                      <Input placeholder='如：叉车维修技师' maxLength={50} {...field} />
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
                    <FormLabel>描述</FormLabel>
                    <FormControl>
                      <Textarea rows={2} maxLength={200} {...field} />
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
        title='删除岗位'
        desc='删除岗位不会删除职位/简历，仅解除关联，确定？'
        confirmText='删除'
        destructive
        isLoading={deleteMutation.isPending}
        handleConfirm={() => { if (deleteTarget) deleteMutation.mutate(deleteTarget.position_id) }}
      />
    </Page>
  )
}
