import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import { adminApi } from '@/api/admin'
import type { AdminAccountDTO } from '@/api/generated/admin'
import { apiErrorMessage } from '@/api/client'
import { Page, PageHeader } from '@/components/page'
import { DataTable, type DataTableColumn } from '@/components/data-table'
import { StatusBadge } from '@/components/status-badge'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { PageError, TableSkeleton } from '@/components/feedback-states'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Form } from '@/components/ui/form'
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { RowActions } from './common'
import { SelectField, TextField } from './form-fields'

const ACCOUNTS_KEY = ['admin', 'admin-accounts'] as const

const createSchema = z.object({
  username: z.string().trim().min(1, '请填写账号'),
  name: z.string().trim().min(1, '请填写姓名'),
  password: z.string().refine((value) => value.length >= 6 && value.length <= 20, '口令长度需为 6-20 位'),
  roleId: z.string(),
})

type CreateValues = z.infer<typeof createSchema>

const passwordSchema = z.object({
  password: z.string().refine((value) => value.length >= 6 && value.length <= 20, '口令长度需为 6-20 位'),
})

type PasswordValues = z.infer<typeof passwordSchema>

function CreateAccountDialog({
  roles,
  open,
  onOpenChange,
}: {
  roles: { role_id: number; name: string }[]
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const queryClient = useQueryClient()
  const form = useForm<CreateValues>({
    resolver: zodResolver(createSchema),
    defaultValues: { username: '', name: '', password: '', roleId: '0' },
  })
  const mutation = useMutation({
    mutationFn: (values: CreateValues) =>
      adminApi.createAdminAccount({
        username: values.username.trim(),
        name: values.name.trim(),
        password: values.password,
        role_id: Number(values.roleId || 0),
      }),
    onSuccess: () => {
      toast.success('管理员已创建')
      void queryClient.invalidateQueries({ queryKey: ACCOUNTS_KEY })
      onOpenChange(false)
    },
    onError: (error) => toast.error(apiErrorMessage(error, '创建管理员失败')),
  })

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>新建管理员</DialogTitle>
          <DialogDescription>账号建好后即出现在列表里，可在列表里给它挂角色</DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form className='space-y-3' onSubmit={form.handleSubmit((values) => mutation.mutate(values))} noValidate>
            <TextField control={form.control} name='username' label='账号' required placeholder='登录用的账号名' />
            <TextField control={form.control} name='name' label='姓名' required placeholder='显示名' />
            <TextField control={form.control} name='password' label='初始口令' required password placeholder='6-20 位' maxLength={20} />
            <SelectField
              control={form.control}
              name='roleId'
              label='角色'
              placeholder='先不挂（未授权）'
              options={[
                { label: '先不挂（未授权）', value: '0' },
                ...roles.map((role) => ({ label: role.name, value: String(role.role_id) })),
              ]}
            />
            <DialogFooter>
              <Button type='button' variant='outline' onClick={() => onOpenChange(false)}>
                取消
              </Button>
              <Button type='submit' disabled={mutation.isPending}>
                {mutation.isPending && <Loader2 className='animate-spin' />}
                创建
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  )
}

function ResetAccountPasswordDialog({
  target,
  open,
  onOpenChange,
}: {
  target: AdminAccountDTO
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const form = useForm<PasswordValues>({
    resolver: zodResolver(passwordSchema),
    defaultValues: { password: '' },
  })
  const mutation = useMutation({
    mutationFn: (values: PasswordValues) => adminApi.resetAdminPassword(target.admin_id, values.password),
    onSuccess: () => {
      toast.success('口令已重置')
      onOpenChange(false)
    },
    onError: (error) => toast.error(apiErrorMessage(error, '重置口令失败')),
  })

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>重置口令</DialogTitle>
          <DialogDescription>
            给「{target.name || target.username}」设一个新口令；该账号的旧登录会话会立即失效
          </DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form className='space-y-3' onSubmit={form.handleSubmit((values) => mutation.mutate(values))} noValidate>
            <TextField control={form.control} name='password' label='新口令' required password placeholder='6-20 位' maxLength={20} />
            <DialogFooter>
              <Button type='button' variant='outline' onClick={() => onOpenChange(false)}>
                取消
              </Button>
              <Button type='submit' disabled={mutation.isPending}>
                {mutation.isPending && <Loader2 className='animate-spin' />}
                重置
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  )
}

export function AdminAccountsPage() {
  const queryClient = useQueryClient()
  const query = useQuery({
    queryKey: ACCOUNTS_KEY,
    queryFn: async () => {
      const [accountRes, roleRes] = await Promise.all([adminApi.listAdminAccounts(), adminApi.listAdminRoles()])
      return { accounts: accountRes?.accounts ?? [], roles: roleRes?.roles ?? [] }
    },
  })
  const accounts = query.data?.accounts ?? []
  const roles = query.data?.roles ?? []

  const [createOpen, setCreateOpen] = useState(false)
  const [pwdTarget, setPwdTarget] = useState<AdminAccountDTO | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<AdminAccountDTO | null>(null)

  const assignMutation = useMutation({
    mutationFn: ({ adminId, roleId }: { adminId: number; roleId: number }) =>
      adminApi.assignAdminRole(adminId, roleId),
    onSuccess: () => {
      toast.success('已保存')
      void queryClient.invalidateQueries({ queryKey: ACCOUNTS_KEY })
    },
    onError: (error) => toast.error(apiErrorMessage(error, '保存角色失败')),
  })

  const deleteMutation = useMutation({
    mutationFn: (adminId: number) => adminApi.deleteAdminAccount(adminId),
    onSuccess: () => {
      toast.success('已删除')
      setDeleteTarget(null)
      void queryClient.invalidateQueries({ queryKey: ACCOUNTS_KEY })
    },
    onError: (error) => toast.error(apiErrorMessage(error, '删除管理员失败')),
  })

  const savingAssignId = assignMutation.isPending ? assignMutation.variables?.adminId : undefined

  function assign(account: AdminAccountDTO, roleId: number) {
    if (!roleId || roleId === account.role_id) return
    assignMutation.mutate({ adminId: account.admin_id, roleId })
  }

  const columns: DataTableColumn<AdminAccountDTO>[] = [
    { id: 'id', header: 'ID', cell: (row) => row.admin_id, headerClassName: 'w-16' },
    { id: 'username', header: '账号', cell: (row) => row.username || '-' },
    { id: 'name', header: '姓名', cell: (row) => row.name || '-' },
    {
      id: 'identity',
      header: '身份',
      cell: (row) =>
        row.protected ? (
          <StatusBadge label='超级管理员' tone='warning' />
        ) : !row.role_id ? (
          <StatusBadge label='未授权' tone='danger' />
        ) : (
          <StatusBadge label='普通管理员' tone='neutral' />
        ),
    },
    {
      id: 'role',
      header: '所挂角色',
      cell: (row) => (
        <Select
          value={String(row.role_id || 0)}
          onValueChange={(value) => assign(row, Number(value))}
          disabled={savingAssignId === row.admin_id}
        >
          <SelectTrigger className='w-[200px]' aria-label='所挂角色'>
            <SelectValue placeholder='选择角色' />
          </SelectTrigger>
          <SelectContent>
            <SelectGroup>
              {roles.map((role) => (
                <SelectItem key={role.role_id} value={String(role.role_id)}>
                  {role.name}
                </SelectItem>
              ))}
            </SelectGroup>
            <SelectItem value='0'>（未授权）</SelectItem>
          </SelectContent>
        </Select>
      ),
    },
    {
      id: 'actions',
      header: '操作',
      headerClassName: 'text-right',
      className: 'text-right',
      cell: (row) => (
        <RowActions
          actions={[
            { key: 'reset', label: '重置口令', onSelect: () => setPwdTarget(row) },
            { key: 'delete', label: '删除', destructive: true, separatorBefore: true, onSelect: () => setDeleteTarget(row) },
          ]}
        />
      ),
    },
  ]

  return (
    <Page>
      <PageHeader
        title='管理员管理'
        actions={<Button onClick={() => setCreateOpen(true)}>新建管理员</Button>}
      />
      {query.error ? (
        <PageError
          title='管理员列表加载失败'
          description={apiErrorMessage(query.error)}
          onRetry={() => void query.refetch()}
          retrying={query.isFetching}
        />
      ) : query.isPending ? (
        <div className='rounded-lg border'>
          <TableSkeleton rows={4} columns={5} />
        </div>
      ) : (
        <DataTable
          rows={accounts}
          columns={columns}
          getRowKey={(row) => row.admin_id}
          emptyTitle='还没有管理员'
          emptyDescription='用「新建管理员」建第一个，再给它挂角色'
          emptyAction={<Button onClick={() => setCreateOpen(true)}>新建管理员</Button>}
        />
      )}

      {createOpen && (
        <CreateAccountDialog
          roles={roles}
          open
          onOpenChange={setCreateOpen}
        />
      )}
      {pwdTarget && (
        <ResetAccountPasswordDialog
          target={pwdTarget}
          open
          onOpenChange={(open) => {
            if (!open) setPwdTarget(null)
          }}
        />
      )}
      <ConfirmDialog
        open={deleteTarget !== null}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null)
        }}
        title='删除管理员'
        desc={deleteTarget ? `确定要删除管理员「${deleteTarget.name || deleteTarget.username}」吗？` : ''}
        confirmText='确定'
        cancelBtnText='取消'
        destructive
        isLoading={deleteMutation.isPending}
        handleConfirm={() => {
          if (deleteTarget) deleteMutation.mutate(deleteTarget.admin_id)
        }}
      />
    </Page>
  )
}
