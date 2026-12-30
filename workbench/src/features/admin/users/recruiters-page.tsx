import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Loader2, Plus } from 'lucide-react'
import { toast } from 'sonner'
import { adminApi, type AdminRecruiter } from '@/api/admin'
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
import { TextField } from './form-fields'

const RECRUITERS_KEY = ['admin', 'recruiters'] as const

const requiredText = (message: string) => z.string().trim().min(1, message)

const createSchema = z.object({
  username: z
    .string()
    .trim()
    .min(1, '请输入账号')
    .min(4, '长度在4到20个字符')
    .max(20, '长度在4到20个字符')
    .regex(/^[a-zA-Z0-9_]+$/, '只能包含字母、数字和下划线'),
  password: z.string().min(1, '密码不能为空').min(6, '密码长度需为 6-20 位').max(20, '密码长度需为 6-20 位'),
  company_name: requiredText('企业名称不能为空'),
  credit_code: requiredText('统一社会信用代码不能为空'),
  business_scope: requiredText('经营范围不能为空'),
  contact_name: requiredText('联系人不能为空'),
  contact_phone: requiredText('联系电话不能为空'),
  contact_email: requiredText('联系邮箱不能为空'),
  wechat: z.string().trim().max(100, '长度不能超过100个字符'),
})

type CreateValues = z.infer<typeof createSchema>

const editSchema = z.object({
  username: z
    .string()
    .trim()
    .refine((value) => value === '' || (value.length >= 4 && value.length <= 20), '长度在4到20个字符')
    .refine((value) => value === '' || /^[a-zA-Z0-9_]+$/.test(value), '只能包含字母、数字和下划线'),
  company_name: requiredText('企业名称不能为空'),
  credit_code: requiredText('统一社会信用代码不能为空'),
  business_scope: requiredText('经营范围不能为空'),
  contact_name: requiredText('联系人不能为空'),
  contact_phone: requiredText('联系电话不能为空'),
  contact_email: requiredText('联系邮箱不能为空'),
  wechat: z.string().trim().max(100, '长度不能超过100个字符'),
})

type EditValues = z.infer<typeof editSchema>

const passwordSchema = z.object({
  password: z.string().min(1, '新密码不能为空').min(6, '密码长度需为 6-20 位').max(20, '密码长度需为 6-20 位'),
})

type PasswordValues = z.infer<typeof passwordSchema>

function CreateRecruiterDialog({
  open,
  onOpenChange,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const queryClient = useQueryClient()
  const form = useForm<CreateValues>({
    resolver: zodResolver(createSchema),
    defaultValues: {
      username: '',
      password: '',
      company_name: '',
      credit_code: '',
      business_scope: '',
      contact_name: '',
      contact_phone: '',
      contact_email: '',
      wechat: '',
    },
  })
  const mutation = useMutation({
    mutationFn: (values: CreateValues) =>
      adminApi.addRecruiter({
        username: values.username.trim(),
        password: values.password,
        company_name: values.company_name.trim(),
        credit_code: values.credit_code.trim(),
        business_scope: values.business_scope.trim(),
        contact_name: values.contact_name.trim(),
        contact_phone: values.contact_phone.trim(),
        contact_email: values.contact_email.trim(),
        wechat: values.wechat.trim() || undefined,
      }),
    onSuccess: () => {
      toast.success('招聘者创建成功')
      void queryClient.invalidateQueries({ queryKey: RECRUITERS_KEY })
      onOpenChange(false)
    },
    onError: (error) => toast.error(apiErrorMessage(error, '创建招聘者失败')),
  })

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className='max-h-[90vh] overflow-y-auto sm:max-w-xl'>
        <DialogHeader>
          <DialogTitle>新增企业招聘者</DialogTitle>
        </DialogHeader>
        <Form {...form}>
          <form className='space-y-3' onSubmit={form.handleSubmit((values) => mutation.mutate(values))} noValidate>
            <TextField control={form.control} name='username' label='用户名' required placeholder='请输入用户名' maxLength={20} />
            <TextField control={form.control} name='password' label='密码' required password placeholder='请输入密码（6-20位）' maxLength={20} />
            <TextField control={form.control} name='company_name' label='企业名称' required placeholder='请输入企业名称' />
            <TextField control={form.control} name='credit_code' label='统一社会信用代码' required placeholder='请输入统一社会信用代码' />
            <TextField control={form.control} name='business_scope' label='经营范围' required placeholder='请输入经营范围' />
            <TextField control={form.control} name='contact_name' label='联系人' required placeholder='请输入联系人' />
            <TextField control={form.control} name='contact_phone' label='联系电话' required placeholder='请输入联系电话' />
            <TextField control={form.control} name='contact_email' label='联系邮箱' required placeholder='请输入联系邮箱' />
            <TextField control={form.control} name='wechat' label='企业微信' placeholder='选填，学员同意交换后可加' maxLength={100} />
            <DialogFooter>
              <Button type='button' variant='outline' onClick={() => onOpenChange(false)}>
                取消
              </Button>
              <Button type='submit' disabled={mutation.isPending}>
                {mutation.isPending && <Loader2 className='animate-spin' />}
                确认创建
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  )
}

function EditRecruiterDialog({
  target,
  open,
  onOpenChange,
}: {
  target: AdminRecruiter
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const queryClient = useQueryClient()
  const form = useForm<EditValues>({
    resolver: zodResolver(editSchema),
    defaultValues: {
      username: target.username || '',
      company_name: target.company_name || '',
      credit_code: target.credit_code || '',
      business_scope: target.business_scope || '',
      contact_name: target.contact_name || '',
      contact_phone: target.contact_phone || '',
      contact_email: target.contact_email || '',
      wechat: target.wechat || '',
    },
  })
  const mutation = useMutation({
    mutationFn: (values: EditValues) => {
      const payload: Parameters<typeof adminApi.editRecruiter>[1] = {
        company_name: values.company_name.trim(),
        credit_code: values.credit_code.trim(),
        business_scope: values.business_scope.trim(),
        contact_name: values.contact_name.trim(),
        contact_phone: values.contact_phone.trim(),
        contact_email: values.contact_email.trim(),
        wechat: values.wechat.trim(),
      }
      const username = values.username.trim()
      if (username) payload.username = username
      return adminApi.editRecruiter(target.id, payload)
    },
    onSuccess: () => {
      toast.success('企业信息已更新')
      void queryClient.invalidateQueries({ queryKey: RECRUITERS_KEY })
      onOpenChange(false)
    },
    onError: (error) => toast.error(apiErrorMessage(error, '更新企业信息失败')),
  })

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className='max-h-[90vh] overflow-y-auto sm:max-w-xl'>
        <DialogHeader>
          <DialogTitle>编辑企业信息</DialogTitle>
        </DialogHeader>
        <Form {...form}>
          <form className='space-y-3' onSubmit={form.handleSubmit((values) => mutation.mutate(values))} noValidate>
            <TextField control={form.control} name='username' label='用户名' placeholder='请输入用户名（4-20位字母/数字/下划线）' maxLength={20} />
            <TextField control={form.control} name='company_name' label='企业名称' required placeholder='请输入企业名称' />
            <TextField control={form.control} name='credit_code' label='统一社会信用代码' required placeholder='请输入统一社会信用代码' />
            <TextField control={form.control} name='business_scope' label='经营范围' required placeholder='请输入经营范围' />
            <TextField control={form.control} name='contact_name' label='联系人' required placeholder='请输入联系人' />
            <TextField control={form.control} name='contact_phone' label='联系电话' required placeholder='请输入联系电话' />
            <TextField control={form.control} name='contact_email' label='联系邮箱' required placeholder='请输入联系邮箱' />
            <TextField control={form.control} name='wechat' label='企业微信' placeholder='选填，学员同意交换后可加' maxLength={100} />
            <DialogFooter>
              <Button type='button' variant='outline' onClick={() => onOpenChange(false)}>
                取消
              </Button>
              <Button type='submit' disabled={mutation.isPending}>
                {mutation.isPending && <Loader2 className='animate-spin' />}
                保存修改
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  )
}

function ResetRecruiterPasswordDialog({
  target,
  open,
  onOpenChange,
}: {
  target: AdminRecruiter
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const form = useForm<PasswordValues>({
    resolver: zodResolver(passwordSchema),
    defaultValues: { password: '' },
  })
  const mutation = useMutation({
    mutationFn: (values: PasswordValues) => adminApi.resetRecruiterPassword(target.id, values.password),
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
              <p className='text-muted-foreground'>招聘者</p>
              <p>{target.username}</p>
            </div>
            <TextField control={form.control} name='password' label='新密码' required password placeholder='请输入新密码（6-20位）' maxLength={20} />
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

export function RecruitersPage() {
  const list = useListState()
  const keyword = list.get('keyword')
  const [keywordDraft, setKeywordDraft] = useKeywordDraft(keyword)
  const [createOpen, setCreateOpen] = useState(false)
  const [editTarget, setEditTarget] = useState<AdminRecruiter | null>(null)
  const [pwdTarget, setPwdTarget] = useState<AdminRecruiter | null>(null)
  const [toggleTarget, setToggleTarget] = useState<AdminRecruiter | null>(null)
  const queryClient = useQueryClient()

  const query = useQuery({
    queryKey: [...RECRUITERS_KEY, list.page, list.pageSize, keyword],
    queryFn: () =>
      adminApi.getRecruiters({
        page: list.page,
        page_size: list.pageSize,
        keyword: keyword || undefined,
      }),
    placeholderData: (previousData) => previousData,
  })

  const rows = query.data?.items ?? []
  const total = query.data?.total ?? 0

  const toggleMutation = useMutation({
    mutationFn: ({ id }: { id: number; label: string }) => adminApi.toggleRecruiterStatus(id),
    onSuccess: (_data, variables) => {
      toast.success(`已${variables.label}`)
      setToggleTarget(null)
      void queryClient.invalidateQueries({ queryKey: RECRUITERS_KEY })
    },
    onError: (error) => toast.error(apiErrorMessage(error, '切换状态失败')),
  })

  const columns: DataTableColumn<AdminRecruiter>[] = [
    { id: 'id', header: 'ID', cell: (row) => row.id, headerClassName: 'w-16' },
    { id: 'company_name', header: '企业名', cell: (row) => row.company_name || '-' },
    { id: 'credit_code', header: '统一社会信用代码', cell: (row) => row.credit_code || '-' },
    { id: 'contact_name', header: '联系人', cell: (row) => row.contact_name || '-' },
    { id: 'contact_phone', header: '联系电话', cell: (row) => row.contact_phone || '-' },
    { id: 'wechat', header: '企业微信', cell: (row) => row.wechat || '-' },
    {
      id: 'status',
      header: '状态',
      cell: (row) => <StatusBadge label={row.status === 1 ? '正常' : '禁用'} tone={row.status === 1 ? 'success' : 'danger'} />,
    },
    { id: 'created_at', header: '创建时间', cell: (row) => formatDateTime(row.created_at) },
    {
      id: 'actions',
      header: '操作',
      headerClassName: 'text-right',
      className: 'text-right',
      cell: (row) => (
        <RowActions
          actions={[
            { key: 'edit', label: '编辑企业信息', onSelect: () => setEditTarget(row) },
            { key: 'resetPwd', label: '重置密码', onSelect: () => setPwdTarget(row) },
            { key: 'toggle', label: row.status === 1 ? '禁用' : '启用', onSelect: () => setToggleTarget(row) },
          ]}
        />
      ),
    },
  ]

  const toggleLabel = toggleTarget ? (toggleTarget.status === 1 ? '禁用' : '启用') : ''

  return (
    <Page>
      <PageHeader
        title='企业招聘者管理'
        actions={
          <Button onClick={() => setCreateOpen(true)}>
            <Plus /> 新增招聘者
          </Button>
        }
      />
      <DataTable
        rows={rows}
        columns={columns}
        getRowKey={(row) => row.id}
        loading={query.isPending}
        error={query.error}
        errorTitle='招聘者列表加载失败'
        errorDescription={query.error ? apiErrorMessage(query.error) : undefined}
        onRetry={() => void query.refetch()}
        retrying={query.isFetching}
        emptyTitle='暂无招聘者'
        emptyDescription={keyword ? '没有匹配关键词的招聘者' : undefined}
        toolbar={
          <SearchToolbar
            value={keywordDraft}
            onChange={setKeywordDraft}
            onSearch={() => list.setParams({ keyword: keywordDraft.trim() || null })}
            placeholder='搜索企业名或账号'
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

      {createOpen && <CreateRecruiterDialog open onOpenChange={setCreateOpen} />}
      {editTarget && (
        <EditRecruiterDialog
          target={editTarget}
          open
          onOpenChange={(open) => {
            if (!open) setEditTarget(null)
          }}
        />
      )}
      {pwdTarget && (
        <ResetRecruiterPasswordDialog
          target={pwdTarget}
          open
          onOpenChange={(open) => {
            if (!open) setPwdTarget(null)
          }}
        />
      )}
      <ConfirmDialog
        open={toggleTarget !== null}
        onOpenChange={(open) => {
          if (!open) setToggleTarget(null)
        }}
        title='提示'
        desc={`确定${toggleLabel}该招聘者账号？`}
        confirmText={toggleLabel || '确定'}
        cancelBtnText='取消'
        destructive={toggleLabel === '禁用'}
        isLoading={toggleMutation.isPending}
        handleConfirm={() => {
          if (toggleTarget) toggleMutation.mutate({ id: toggleTarget.id, label: toggleLabel })
        }}
      />
    </Page>
  )
}
