import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowRight, Loader2, RefreshCw } from 'lucide-react'
import { toast } from 'sonner'
import { adminApi, type ProfileChangeRequest } from '@/api/admin'
import { apiErrorMessage } from '@/api/client'
import { Page, PageHeader } from '@/components/page'
import { SectionCard } from '@/components/section-card'
import { DataTable, type DataTableColumn } from '@/components/data-table'
import { PaginationBar } from '@/components/pagination-bar'
import { StatusBadge } from '@/components/status-badge'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Form } from '@/components/ui/form'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { formatDateTime } from '@/lib/format'
import { useListState } from '@/hooks/use-list-state'
import { resolveFileUrl } from '@/utils/fileUrl'
import { TextareaField } from './form-fields'

const REVIEWS_KEY = ['admin', 'profile-reviews'] as const

const STATUS_VALUES = ['pending', 'approved', 'rejected'] as const
type ReviewStatus = (typeof STATUS_VALUES)[number]

const STATUS_TABS: { value: ReviewStatus; label: string }[] = [
  { value: 'pending', label: '待审核' },
  { value: 'approved', label: '已通过' },
  { value: 'rejected', label: '已拒绝' },
]

const rejectSchema = z.object({
  reason: z.string().max(200, '长度不能超过200个字符'),
})

type RejectValues = z.infer<typeof rejectSchema>

function reviewAvatarUrl(value?: string | null): string | undefined {
  if (!value) return undefined
  const rewritten = value.replace(
    /^https:\/\/(?:www\.gccsmile\.com|cdn\.gdyidao\.cn)\/avatars\//i,
    'https://assets.gdyidao.cn/avatars/'
  )
  const resolved = resolveFileUrl(rewritten)
  return resolved || undefined
}

function displayName(row: ProfileChangeRequest) {
  return row.username
}

function RejectDialog({
  target,
  open,
  onOpenChange,
}: {
  target: ProfileChangeRequest
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const queryClient = useQueryClient()
  const form = useForm<RejectValues>({
    resolver: zodResolver(rejectSchema),
    defaultValues: { reason: '' },
  })
  const mutation = useMutation({
    mutationFn: (values: RejectValues) => adminApi.rejectProfileReview(target.id, values.reason.trim()),
    onSuccess: () => {
      toast.success('已驳回')
      void queryClient.invalidateQueries({ queryKey: REVIEWS_KEY })
      onOpenChange(false)
    },
    onError: (error) => toast.error(apiErrorMessage(error, '驳回失败')),
  })

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>驳回修改</DialogTitle>
        </DialogHeader>
        <Form {...form}>
          <form className='space-y-3' onSubmit={form.handleSubmit((values) => mutation.mutate(values))} noValidate>
            <TextareaField
              control={form.control}
              name='reason'
              label='驳回原因'
              placeholder='请输入驳回原因（选填）'
              maxLength={200}
              rows={3}
            />
            <DialogFooter>
              <Button type='button' variant='outline' onClick={() => onOpenChange(false)}>
                取消
              </Button>
              <Button type='submit' disabled={mutation.isPending}>
                {mutation.isPending && <Loader2 className='animate-spin' />}
                确认驳回
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  )
}

export function ProfileReviewPage() {
  const list = useListState()
  const rawStatus = list.get('status', 'pending')
  const status: ReviewStatus = (STATUS_VALUES as readonly string[]).includes(rawStatus)
    ? (rawStatus as ReviewStatus)
    : 'pending'
  const [approveTarget, setApproveTarget] = useState<ProfileChangeRequest | null>(null)
  const [rejectTarget, setRejectTarget] = useState<ProfileChangeRequest | null>(null)
  const queryClient = useQueryClient()

  const query = useQuery({
    queryKey: [...REVIEWS_KEY, status, list.page, list.pageSize],
    queryFn: () =>
      adminApi.listProfileReviews({
        status,
        page: list.page,
        page_size: list.pageSize,
      }),
    placeholderData: (previousData) => previousData,
  })

  const rows = query.data?.items ?? []
  const total = query.data?.total ?? 0

  const approveMutation = useMutation({
    mutationFn: (id: number) => adminApi.approveProfileReview(id),
    onSuccess: () => {
      toast.success('已通过审核')
      setApproveTarget(null)
      void queryClient.invalidateQueries({ queryKey: REVIEWS_KEY })
    },
    onError: (error) => toast.error(apiErrorMessage(error, '审核失败')),
  })

  const columns: DataTableColumn<ProfileChangeRequest>[] = [
    { id: 'id', header: 'ID', cell: (row) => row.id, headerClassName: 'w-16' },
    {
      id: 'user',
      header: '用户',
      cell: (row) => (
        <div className='flex items-center gap-2.5'>
          <Avatar className='size-8'>
            <AvatarImage src={reviewAvatarUrl(row.avatar_url)} alt={displayName(row)} />
            <AvatarFallback>{displayName(row).charAt(0).toUpperCase()}</AvatarFallback>
          </Avatar>
          <div className='flex flex-col leading-tight'>
            <span className='text-sm'>{displayName(row)}</span>
            <span className='text-xs text-muted-foreground'>@{row.username}</span>
          </div>
        </div>
      ),
    },
    {
      id: 'field_type',
      header: '修改项',
      cell: (row) => (
        <StatusBadge label={row.field_type === 'nickname' ? '昵称' : '头像'} tone={row.field_type === 'nickname' ? 'info' : 'warning'} />
      ),
    },
    {
      id: 'values',
      header: '原值 → 新值',
      cell: (row) =>
        row.field_type === 'nickname' ? (
          <div className='flex items-center gap-2'>
            <span className='text-muted-foreground line-through'>{row.old_value || '（空）'}</span>
            <ArrowRight className='size-4 text-muted-foreground' />
            <span className='font-medium'>{row.new_value}</span>
          </div>
        ) : (
          <div className='flex items-center gap-2'>
            <Avatar className='size-9'>
              <AvatarImage src={reviewAvatarUrl(row.old_value)} alt='旧头像' />
              <AvatarFallback>旧</AvatarFallback>
            </Avatar>
            <ArrowRight className='size-4 text-muted-foreground' />
            <Avatar className='size-9'>
              <AvatarImage src={reviewAvatarUrl(row.new_value)} alt='新头像' />
              <AvatarFallback>新</AvatarFallback>
            </Avatar>
          </div>
        ),
    },
    { id: 'created_at', header: '提交时间', cell: (row) => formatDateTime(row.created_at) },
    ...(status === 'rejected'
      ? [{ id: 'reject_reason', header: '驳回原因', cell: (row: ProfileChangeRequest) => row.reject_reason || '-' }]
      : []),
    {
      id: 'actions',
      header: '操作',
      headerClassName: 'text-right',
      className: 'text-right',
      cell: (row) =>
        row.status === 'pending' ? (
          <div className='flex items-center justify-end gap-1'>
            <Button variant='link' size='sm' className='text-success' onClick={() => setApproveTarget(row)}>
              通过
            </Button>
            <Button variant='link' size='sm' className='text-destructive' onClick={() => setRejectTarget(row)}>
              驳回
            </Button>
          </div>
        ) : (
          <StatusBadge label={row.status === 'approved' ? '已通过' : '已拒绝'} tone={row.status === 'approved' ? 'success' : 'danger'} />
        ),
    },
  ]

  return (
    <Page>
      <PageHeader
        title='资料审核（昵称 / 头像）'
        actions={
          <Button
            variant='outline'
            size='icon'
            aria-label='刷新'
            disabled={query.isFetching}
            onClick={() => void query.refetch()}
          >
            <RefreshCw className={query.isFetching ? 'animate-spin' : undefined} />
          </Button>
        }
      />
      <SectionCard contentClassName='flex flex-col gap-4'>
        <Tabs value={status} onValueChange={(value) => list.setParams({ status: value })}>
          <TabsList>
            {STATUS_TABS.map((tab) => (
              <TabsTrigger key={tab.value} value={tab.value}>
                {tab.label}
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
        <DataTable
          rows={rows}
          columns={columns}
          getRowKey={(row) => row.id}
          loading={query.isPending}
          error={query.error}
          errorTitle='资料审核列表加载失败'
          errorDescription={query.error ? apiErrorMessage(query.error) : undefined}
          onRetry={() => void query.refetch()}
          retrying={query.isFetching}
          emptyTitle='暂无审核记录'
          footer={
            total > 0 ? (
              <PaginationBar page={list.page} pageSize={list.pageSize} total={total} onPageChange={list.setPage} />
            ) : null
          }
        />
      </SectionCard>

      <ConfirmDialog
        open={approveTarget !== null}
        onOpenChange={(open) => {
          if (!open) setApproveTarget(null)
        }}
        title='通过审核'
        desc='确认通过该修改？通过后立即生效。'
        confirmText='确定'
        cancelBtnText='取消'
        isLoading={approveMutation.isPending}
        handleConfirm={() => {
          if (approveTarget) approveMutation.mutate(approveTarget.id)
        }}
      />
      {rejectTarget && (
        <RejectDialog
          target={rejectTarget}
          open
          onOpenChange={(open) => {
            if (!open) setRejectTarget(null)
          }}
        />
      )}
    </Page>
  )
}
