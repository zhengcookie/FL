import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Loader2, Plus } from 'lucide-react'
import { toast } from 'sonner'
import { adminApi, type AdminTutor } from '@/api/admin'
import { apiErrorMessage } from '@/api/client'
import { Page, PageHeader } from '@/components/page'
import { DataTable, type DataTableColumn } from '@/components/data-table'
import { PaginationBar } from '@/components/pagination-bar'
import { StatusBadge } from '@/components/status-badge'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { PageError, TableSkeleton } from '@/components/feedback-states'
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
import { SelectField, TextField } from './form-fields'
import { TutorCourseAssignSheet } from './tutor-course-assign-sheet'
import { TutorRolePanel } from './tutor-role-panel'

const TUTORS_KEY = ['admin', 'tutors'] as const
const ROLES_KEY = ['admin', 'tutor-roles'] as const

const createSchema = z.object({
  username: z
    .string()
    .trim()
    .min(1, '请输入账号')
    .min(4, '长度在4到20个字符')
    .max(20, '长度在4到20个字符')
    .regex(/^[a-zA-Z0-9_]+$/, '只能包含字母、数字和下划线'),
  password: z.string().min(1, '请输入密码').min(6, '长度在6到20个字符').max(20, '长度在6到20个字符'),
  name: z.string().trim().min(1, '请输入姓名').min(2, '长度在2到10个字符').max(10, '长度在2到10个字符'),
})

type CreateValues = z.infer<typeof createSchema>

const passwordSchema = z.object({
  password: z.string().min(1, '请输入密码').min(6, '长度在6到20个字符').max(20, '长度在6到20个字符'),
})

type PasswordValues = z.infer<typeof passwordSchema>

const roleSchema = z.object({ roleId: z.string() })

type RoleValues = z.infer<typeof roleSchema>

function CreateTutorDialog({
  open,
  onOpenChange,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const queryClient = useQueryClient()
  const form = useForm<CreateValues>({
    resolver: zodResolver(createSchema),
    defaultValues: { username: '', password: '', name: '' },
  })
  const mutation = useMutation({
    mutationFn: (values: CreateValues) =>
      adminApi.addTutor({ username: values.username.trim(), password: values.password, name: values.name.trim() }),
    onSuccess: () => {
      toast.success('讲师添加成功')
      void queryClient.invalidateQueries({ queryKey: TUTORS_KEY })
      onOpenChange(false)
    },
    onError: (error) => toast.error(apiErrorMessage(error, '添加讲师失败')),
  })

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>新增讲师</DialogTitle>
        </DialogHeader>
        <Form {...form}>
          <form className='space-y-3' onSubmit={form.handleSubmit((values) => mutation.mutate(values))} noValidate>
            <TextField control={form.control} name='username' label='用户名' required placeholder='请输入用户名（3-20字符）' maxLength={20} />
            <TextField control={form.control} name='password' label='密码' required password placeholder='请输入密码（6-20字符）' maxLength={20} />
            <TextField control={form.control} name='name' label='姓名' required placeholder='请输入姓名（2-10字符）' maxLength={10} />
            <DialogFooter>
              <Button type='button' variant='outline' onClick={() => onOpenChange(false)}>
                取消
              </Button>
              <Button type='submit' disabled={mutation.isPending}>
                {mutation.isPending && <Loader2 className='animate-spin' />}
                确认添加
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  )
}

function ResetTutorPasswordDialog({
  target,
  open,
  onOpenChange,
}: {
  target: AdminTutor
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const form = useForm<PasswordValues>({
    resolver: zodResolver(passwordSchema),
    defaultValues: { password: '' },
  })
  const mutation = useMutation({
    mutationFn: (values: PasswordValues) => adminApi.resetTutorPassword(target.tutor_id, values.password),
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
              <p className='text-muted-foreground'>讲师</p>
              <p>{target.name}</p>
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

function AssignTutorRoleDialog({
  tutor,
  open,
  onOpenChange,
}: {
  tutor: AdminTutor
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const queryClient = useQueryClient()
  const rolesQuery = useQuery({ queryKey: ROLES_KEY, queryFn: () => adminApi.listTutorRoles(), enabled: open })
  const roles = rolesQuery.data?.roles ?? []
  const form = useForm<RoleValues>({
    resolver: zodResolver(roleSchema),
    defaultValues: { roleId: tutor.role_id > 0 ? String(tutor.role_id) : '0' },
  })
  const mutation = useMutation({
    mutationFn: (values: RoleValues) => adminApi.assignTutorRole(tutor.tutor_id, Number(values.roleId || 0)),
    onSuccess: () => {
      toast.success('已保存')
      void queryClient.invalidateQueries({ queryKey: TUTORS_KEY })
      onOpenChange(false)
    },
    onError: (error) => toast.error(apiErrorMessage(error, '分配讲师角色失败')),
  })

  const options = [
    { label: '（不挂角色）', value: '0' },
    ...roles.map((role) => ({
      label: role.protected ? `${role.name}（全权）` : role.name,
      value: String(role.role_id),
    })),
  ]

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>分配讲师角色</DialogTitle>
        </DialogHeader>
        <div className='space-y-1 text-sm'>
          <p>讲师：{tutor.name}</p>
        </div>
        {rolesQuery.error ? (
          <PageError
            title='加载讲师角色失败'
            description={apiErrorMessage(rolesQuery.error)}
            onRetry={() => void rolesQuery.refetch()}
            retrying={rolesQuery.isFetching}
          />
        ) : rolesQuery.isPending ? (
          <TableSkeleton rows={2} columns={1} />
        ) : (
          <Form {...form}>
            <form className='space-y-3' onSubmit={form.handleSubmit((values) => mutation.mutate(values))} noValidate>
              <SelectField
                control={form.control}
                name='roleId'
                label='讲师角色'
                placeholder='选择讲师角色'
                options={options}
              />
              <p className='text-xs text-muted-foreground'>
                不选即摘掉角色（该讲师将失去全部讲师权限）。变更最多 40 秒后生效。
              </p>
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
        )}
      </DialogContent>
    </Dialog>
  )
}

export function TutorsPage() {
  const list = useListState()
  const keyword = list.get('keyword')
  const [keywordDraft, setKeywordDraft] = useKeywordDraft(keyword)
  const [createOpen, setCreateOpen] = useState(false)
  const [pwdTarget, setPwdTarget] = useState<AdminTutor | null>(null)
  const [roleTarget, setRoleTarget] = useState<AdminTutor | null>(null)
  const [assignTarget, setAssignTarget] = useState<AdminTutor | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<AdminTutor | null>(null)
  const queryClient = useQueryClient()

  const query = useQuery({
    queryKey: [...TUTORS_KEY, list.page, list.pageSize, keyword],
    queryFn: () =>
      adminApi.getTutors({
        page: list.page,
        page_size: list.pageSize,
        keyword: keyword || undefined,
      }),
    placeholderData: (previousData) => previousData,
  })

  const rows = query.data?.items ?? []
  const total = query.data?.total ?? 0

  const toggleMutation = useMutation({
    mutationFn: ({ tutorId }: { tutorId: number; label: string }) => adminApi.toggleTutorStatus(tutorId),
    onSuccess: (_result, variables) => {
      toast.success(variables.label)
      void queryClient.invalidateQueries({ queryKey: TUTORS_KEY })
    },
    onError: (error) => toast.error(apiErrorMessage(error, '切换状态失败')),
  })

  const deleteMutation = useMutation({
    mutationFn: (tutorId: number) => adminApi.deleteTutor(tutorId),
    onSuccess: () => {
      toast.success('讲师已删除')
      setDeleteTarget(null)
      void queryClient.invalidateQueries({ queryKey: TUTORS_KEY })
    },
    onError: (error) => toast.error(apiErrorMessage(error, '删除讲师失败')),
  })

  const columns: DataTableColumn<AdminTutor>[] = [
    { id: 'id', header: 'ID', cell: (row) => row.tutor_id, headerClassName: 'w-16' },
    { id: 'username', header: '用户名', cell: (row) => row.username || '-' },
    { id: 'name', header: '姓名', cell: (row) => row.name || '-' },
    {
      id: 'role',
      header: '角色',
      cell: (row) =>
        row.role_id ? (
          <StatusBadge label={row.role_name} tone={row.protected ? 'warning' : 'info'} />
        ) : (
          <StatusBadge label='未授权' tone='neutral' />
        ),
    },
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
            { key: 'assignCourses', label: '分配课程', onSelect: () => setAssignTarget(row) },
            { key: 'assignRole', label: '分配角色', onSelect: () => setRoleTarget(row) },
            { key: 'resetPwd', label: '重置密码', onSelect: () => setPwdTarget(row) },
            {
              key: 'toggle',
              label: row.status === 1 ? '禁用' : '启用',
              onSelect: () => toggleMutation.mutate({ tutorId: row.tutor_id, label: row.status === 1 ? '已禁用' : '已启用' }),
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
        title='讲师管理'
        actions={
          <Button onClick={() => setCreateOpen(true)}>
            <Plus /> 新增讲师
          </Button>
        }
      />
      <DataTable
        rows={rows}
        columns={columns}
        getRowKey={(row) => row.tutor_id}
        loading={query.isPending}
        error={query.error}
        errorTitle='讲师列表加载失败'
        errorDescription={query.error ? apiErrorMessage(query.error) : undefined}
        onRetry={() => void query.refetch()}
        retrying={query.isFetching}
        emptyTitle='暂无讲师'
        emptyDescription={keyword ? '没有匹配关键词的讲师' : undefined}
        toolbar={
          <SearchToolbar
            value={keywordDraft}
            onChange={setKeywordDraft}
            onSearch={() => list.setParams({ keyword: keywordDraft.trim() || null })}
            placeholder='搜索用户名或姓名'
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

      <TutorRolePanel />

      {createOpen && <CreateTutorDialog open onOpenChange={setCreateOpen} />}
      {pwdTarget && (
        <ResetTutorPasswordDialog
          target={pwdTarget}
          open
          onOpenChange={(open) => {
            if (!open) setPwdTarget(null)
          }}
        />
      )}
      {roleTarget && (
        <AssignTutorRoleDialog
          tutor={roleTarget}
          open
          onOpenChange={(open) => {
            if (!open) setRoleTarget(null)
          }}
        />
      )}
      {assignTarget && (
        <TutorCourseAssignSheet
          tutorId={assignTarget.tutor_id}
          tutorName={assignTarget.name}
          open
          onOpenChange={(open) => {
            if (!open) setAssignTarget(null)
          }}
        />
      )}
      <ConfirmDialog
        open={deleteTarget !== null}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null)
        }}
        title='删除讲师'
        desc='确定删除该讲师？删除后不可恢复'
        confirmText='删除'
        cancelBtnText='取消'
        destructive
        isLoading={deleteMutation.isPending}
        handleConfirm={() => {
          if (deleteTarget) deleteMutation.mutate(deleteTarget.tutor_id)
        }}
      />
    </Page>
  )
}