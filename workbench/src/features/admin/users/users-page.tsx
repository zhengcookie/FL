import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Loader2, Plus } from 'lucide-react'
import { toast } from 'sonner'
import { adminApi, type HrwaiUser } from '@/api/admin'
import { apiErrorMessage } from '@/api/client'
import { Page, PageHeader } from '@/components/page'
import { DataTable, type DataTableColumn } from '@/components/data-table'
import { PaginationBar } from '@/components/pagination-bar'
import { StatusBadge } from '@/components/status-badge'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Form } from '@/components/ui/form'
import { formatDateTime } from '@/lib/format'
import { useListState } from '@/hooks/use-list-state'
import { RowActions, SearchToolbar, useKeywordDraft } from './common'
import { TextField, SelectField } from './form-fields'

const USERS_KEY = ['admin', 'hrwai-users'] as const

const PHONE_PATTERN = /^1[3-9]\d{9}$/
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const ACCOUNT_PATTERN = /^[A-Za-z0-9_]{4,20}$/

const createSchema = z.object({
  phone: z.string().trim().min(1, '请输入手机号').regex(PHONE_PATTERN, '请输入正确的11位手机号'),
  password: z.string().min(1, '请输入密码').min(6, '长度在6到20个字符').max(20, '长度在6到20个字符'),
  account: z
    .string()
    .trim()
    .refine((value) => value === '' || ACCOUNT_PATTERN.test(value), '长度在4到20个字符，且只能包含字母、数字和下划线'),
  username: z.string().trim().max(30, '长度不能超过30个字符'),
  email: z
    .string()
    .trim()
    .refine((value) => value === '' || EMAIL_PATTERN.test(value), '请输入正确的邮箱地址'),
  company: z.string().trim().max(50, '长度不能超过50个字符'),
})

type CreateValues = z.infer<typeof createSchema>

const editSchema = z.object({
  username: z.string().trim().max(30, '长度不能超过30个字符'),
  email: z
    .string()
    .trim()
    .refine((value) => value === '' || EMAIL_PATTERN.test(value), '请输入正确的邮箱地址'),
  company: z.string().trim().max(50, '长度不能超过50个字符'),
  status: z.string(),
})

type EditValues = z.infer<typeof editSchema>

const passwordSchema = z.object({
  password: z.string().min(1, '请输入密码').min(6, '长度在6到20个字符').max(20, '长度在6到20个字符'),
})

type PasswordValues = z.infer<typeof passwordSchema>

function CreateUserDialog({
  open,
  onOpenChange,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const queryClient = useQueryClient()
  const form = useForm<CreateValues>({
    resolver: zodResolver(createSchema),
    defaultValues: { phone: '', password: '', account: '', username: '', email: '', company: '' },
  })
  const mutation = useMutation({
    mutationFn: (values: CreateValues) =>
      adminApi.createHrwaiUser({
        phone: values.phone.trim(),
        password: values.password,
        account: values.account.trim() || undefined,
        username: values.username.trim() || undefined,
        email: values.email.trim() || undefined,
        company: values.company.trim() || undefined,
      }),
    onSuccess: (created) => {
      toast.success(created?.username ? `用户添加成功，昵称：${created.username}` : '用户添加成功')
      void queryClient.invalidateQueries({ queryKey: USERS_KEY })
      onOpenChange(false)
    },
    onError: (error) => toast.error(apiErrorMessage(error, '添加用户失败')),
  })

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className='max-h-[90vh] overflow-y-auto'>
        <DialogHeader>
          <DialogTitle>新增 HRWAI 用户</DialogTitle>
        </DialogHeader>
        <Form {...form}>
          <form className='space-y-3' onSubmit={form.handleSubmit((values) => mutation.mutate(values))} noValidate>
            <TextField control={form.control} name='phone' label='手机号' required placeholder='请输入手机号' maxLength={11} />
            <TextField control={form.control} name='password' label='密码' required password placeholder='请输入密码（6-20字符）' maxLength={20} />
            <TextField control={form.control} name='account' label='账号' placeholder='选填，缺省自动生成（4-20位字母/数字/下划线）' maxLength={20} />
            <TextField control={form.control} name='username' label='昵称' placeholder='选填，缺省自动生成' maxLength={30} />
            <TextField control={form.control} name='email' label='邮箱' placeholder='选填' maxLength={50} />
            <TextField control={form.control} name='company' label='公司' placeholder='选填' maxLength={50} />
            <DialogFooter>
              <Button type='button' variant='outline' onClick={() => onOpenChange(false)}>
                取消
              </Button>
              <Button type='submit' disabled={mutation.isPending}>
                {mutation.isPending && <Loader2 className='animate-spin' />}
                确认
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  )
}

function EditUserDialog({
  target,
  open,
  onOpenChange,
}: {
  target: HrwaiUser
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const queryClient = useQueryClient()
  const form = useForm<EditValues>({
    resolver: zodResolver(editSchema),
    defaultValues: {
      username: target.username || '',
      email: target.email || '',
      company: target.company || '',
      status: String(target.status),
    },
  })
  const mutation = useMutation({
    mutationFn: (values: EditValues) =>
      adminApi.updateHrwaiUser(target.id, {
        username: values.username.trim(),
        email: values.email.trim() || undefined,
        company: values.company.trim() || undefined,
        status: Number(values.status),
      }),
    onSuccess: () => {
      toast.success('用户信息已更新')
      void queryClient.invalidateQueries({ queryKey: USERS_KEY })
      onOpenChange(false)
    },
    onError: (error) => toast.error(apiErrorMessage(error, '更新用户失败')),
  })

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>编辑 HRWAI 用户</DialogTitle>
        </DialogHeader>
        <Form {...form}>
          <form className='space-y-3' onSubmit={form.handleSubmit((values) => mutation.mutate(values))} noValidate>
            <TextField control={form.control} name='username' label='昵称' placeholder='请输入昵称' maxLength={30} />
            <TextField control={form.control} name='email' label='邮箱' placeholder='选填' maxLength={50} />
            <TextField control={form.control} name='company' label='公司' placeholder='选填' maxLength={50} />
            <SelectField
              control={form.control}
              name='status'
              label='状态'
              options={[
                { label: '正常', value: '1' },
                { label: '禁用', value: '0' },
              ]}
            />
            <DialogFooter>
              <Button type='button' variant='outline' onClick={() => onOpenChange(false)}>
                取消
              </Button>
              <Button type='submit' disabled={mutation.isPending}>
                {mutation.isPending && <Loader2 className='animate-spin' />}
                保存
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  )
}

function ResetPasswordDialog({
  target,
  open,
  onOpenChange,
}: {
  target: HrwaiUser
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const form = useForm<PasswordValues>({
    resolver: zodResolver(passwordSchema),
    defaultValues: { password: '' },
  })
  const mutation = useMutation({
    mutationFn: (values: PasswordValues) => adminApi.resetHrwaiUserPassword(target.id, values.password),
    onSuccess: () => {
      toast.success('密码已重置')
      onOpenChange(false)
    },
    onError: (error) => toast.error(apiErrorMessage(error, '重置密码失败')),
  })

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>重置密码</DialogTitle>
        </DialogHeader>
        <Form {...form}>
          <form className='space-y-3' onSubmit={form.handleSubmit((values) => mutation.mutate(values))} noValidate>
            <div className='space-y-1 text-sm'>
              <p className='text-muted-foreground'>用户</p>
              <p>{target.username || '-'}（{target.account || '-'}）</p>
            </div>
            <TextField control={form.control} name='password' label='新密码' required password placeholder='请输入新密码（6-20字符）' maxLength={20} />
            <DialogFooter>
              <Button type='button' variant='outline' onClick={() => onOpenChange(false)}>
                取消
              </Button>
              <Button type='submit' disabled={mutation.isPending}>
                {mutation.isPending && <Loader2 className='animate-spin' />}
                确认重置
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  )
}

export function UsersPage() {
  const list = useListState()
  const keyword = list.get('keyword')
  const [keywordDraft, setKeywordDraft] = useKeywordDraft(keyword)
  const [createOpen, setCreateOpen] = useState(false)
  const [editTarget, setEditTarget] = useState<HrwaiUser | null>(null)
  const [pwdTarget, setPwdTarget] = useState<HrwaiUser | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<HrwaiUser | null>(null)
  const queryClient = useQueryClient()

  const query = useQuery({
    queryKey: [...USERS_KEY, list.page, list.pageSize, keyword],
    queryFn: () =>
      adminApi.getHrwaiUsers({
        page: list.page,
        page_size: list.pageSize,
        keyword: keyword || undefined,
      }),
    placeholderData: (previousData) => previousData,
  })

  const rows = query.data?.items ?? []
  const total = query.data?.total ?? 0

  const toggleMutation = useMutation({
    mutationFn: (id: number) => adminApi.toggleHrwaiUserStatus(id),
    onSuccess: (result) => {
      toast.success(result?.status === 1 ? '已启用' : '已禁用')
      void queryClient.invalidateQueries({ queryKey: USERS_KEY })
    },
    onError: (error) => toast.error(apiErrorMessage(error, '切换状态失败')),
  })

  const deleteMutation = useMutation({
    mutationFn: (id: number) => adminApi.deleteHrwaiUser(id),
    onSuccess: () => {
      toast.success('用户已删除')
      setDeleteTarget(null)
      void queryClient.invalidateQueries({ queryKey: USERS_KEY })
    },
    onError: (error) => toast.error(apiErrorMessage(error, '删除用户失败')),
  })

  const columns: DataTableColumn<HrwaiUser>[] = [
    { id: 'id', header: 'ID', cell: (row) => row.id, headerClassName: 'w-16' },
    { id: 'uid', header: 'UID', cell: (row) => row.uid || '-' },
    { id: 'account', header: '账号', cell: (row) => row.account || '-' },
    { id: 'username', header: '昵称', cell: (row) => row.username || '-' },
    { id: 'phone', header: '手机号', cell: (row) => row.phone || '-' },
    { id: 'email', header: '邮箱', cell: (row) => row.email || '-' },
    { id: 'company', header: '公司', cell: (row) => row.company || '-' },
    {
      id: 'status',
      header: '状态',
      cell: (row) => <StatusBadge label={row.status === 1 ? '正常' : '禁用'} tone={row.status === 1 ? 'success' : 'danger'} />,
    },
    { id: 'created_at', header: '注册时间', cell: (row) => formatDateTime(row.created_at) },
    {
      id: 'actions',
      header: '操作',
      headerClassName: 'text-right',
      className: 'text-right',
      cell: (row) => (
        <RowActions
          actions={[
            { key: 'edit', label: '编辑', onSelect: () => setEditTarget(row) },
            { key: 'resetPwd', label: '重置密码', onSelect: () => setPwdTarget(row) },
            {
              key: 'toggle',
              label: row.status === 1 ? '禁用' : '启用',
              onSelect: () => toggleMutation.mutate(row.id),
              disabled: toggleMutation.isPending,
            },
            { key: 'delete', label: '删除', destructive: true, separatorBefore: true, onSelect: () => setDeleteTarget(row) },
          ]}
        />
      ),
    },
  ]

  return (
    <Page>
      <PageHeader
        title='HRWAI 用户管理'
        actions={
          <Button onClick={() => setCreateOpen(true)}>
            <Plus /> 新增用户
          </Button>
        }
      />
      <DataTable
        rows={rows}
        columns={columns}
        getRowKey={(row) => row.id}
        loading={query.isPending}
        error={query.error}
        errorTitle='用户列表加载失败'
        errorDescription={query.error ? apiErrorMessage(query.error) : undefined}
        onRetry={() => void query.refetch()}
        retrying={query.isFetching}
        emptyTitle='暂无用户'
        emptyDescription={keyword ? '没有匹配关键词的用户' : undefined}
        toolbar={
          <SearchToolbar
            value={keywordDraft}
            onChange={setKeywordDraft}
            onSearch={() => list.setParams({ keyword: keywordDraft.trim() || null })}
            placeholder='搜索账号 / 昵称 / 手机号'
          />
        }
        footer={
          total > 0 ? (
            <PaginationBar
              page={list.page}
              pageSize={list.pageSize}
              total={total}
              onPageChange={list.setPage}
              onPageSizeChange={list.setPageSize}
            />
          ) : null
        }
      />

      {createOpen && <CreateUserDialog open onOpenChange={setCreateOpen} />}
      {editTarget && (
        <EditUserDialog
          target={editTarget}
          open
          onOpenChange={(open) => {
            if (!open) setEditTarget(null)
          }}
        />
      )}
      {pwdTarget && (
        <ResetPasswordDialog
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
        title='删除用户'
        desc='确定删除该用户？删除后不可恢复'
        confirmText='删除'
        cancelBtnText='取消'
        destructive
        isLoading={deleteMutation.isPending}
        handleConfirm={() => {
          if (deleteTarget) deleteMutation.mutate(deleteTarget.id)
        }}
      />
    </Page>
  )
}
