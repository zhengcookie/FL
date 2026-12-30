import { useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { MoreHorizontal } from 'lucide-react'
import { toast } from 'sonner'
import { questionBankApi } from '@/api/questionBank'
import { trainingApi } from '@/api/training'
import { apiErrorMessage } from '@/api/client'
import { useListState } from '@/hooks/use-list-state'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { DataTable, type DataTableColumn } from '@/components/data-table'
import { Page, PageHeader } from '@/components/page'
import { PaginationBar } from '@/components/pagination-bar'
import { StatusBadge } from '@/components/status-badge'
import { RejectReasonDialog } from './reject-dialog'
import { QuestionDetailDialog, type ReviewQuestion } from './question-review-detail'
import {
  PublicEligibility,
  describeQuestionStatus,
  questionStatusOptions,
  questionTypeOptions,
  trainingCategoryOptions,
  typeMap,
} from './shared'

type RejectTarget = { mode: 'single'; id: number } | { mode: 'batch' }

export function QuestionReviewPage() {
  const queryClient = useQueryClient()
  const { page, pageSize, get, setParams, setPage, setPageSize } = useListState({ defaultPageSize: 10 })
  const typeParam = get('type')
  const statusParam = get('status', 'pending') || 'pending'
  const categoryParam = get('category_id', 'all') || 'all'
  const keywordParam = get('keyword')
  const [keywordInput, setKeywordInput] = useState(keywordParam)
  const [syncedKeyword, setSyncedKeyword] = useState(keywordParam)
  if (syncedKeyword !== keywordParam) {
    setSyncedKeyword(keywordParam)
    setKeywordInput(keywordParam)
  }
  const [selectedIds, setSelectedIds] = useState<number[]>([])
  const [detailOpen, setDetailOpen] = useState(false)
  const [currentQuestion, setCurrentQuestion] = useState<ReviewQuestion | null>(null)
  const [rejectTarget, setRejectTarget] = useState<RejectTarget | null>(null)
  const [publishTarget, setPublishTarget] = useState<ReviewQuestion | null>(null)
  const [batchPublishOpen, setBatchPublishOpen] = useState(false)

  const statusFilter = statusParam === 'all' ? undefined : statusParam
  const categoryFilter =
    categoryParam === 'all' || categoryParam === 'legacy'
      ? categoryParam
      : Number.isFinite(Number(categoryParam))
        ? Number(categoryParam)
        : 'all'

  const categoriesQuery = useQuery({
    queryKey: ['admin', 'training-categories'],
    queryFn: () => trainingApi.getAdminCategories(),
  })
  const categories = useMemo(() => categoriesQuery.data?.categories ?? [], [categoriesQuery.data])
  const categoryOptions = useMemo(() => trainingCategoryOptions(categories, '全部分类'), [categories])

  const questionsQuery = useQuery({
    queryKey: ['admin', 'questions', page, pageSize, typeParam, statusFilter, categoryFilter, keywordParam],
    queryFn: () =>
      questionBankApi.getQuestions({
        page,
        page_size: pageSize,
        ...(typeParam ? { type: typeParam } : {}),
        ...(statusFilter ? { status: statusFilter } : {}),
        ...(keywordParam ? { keyword: keywordParam } : {}),
        category_id: categoryFilter,
      }),
    placeholderData: (previous) => previous,
  })
  const questions = questionsQuery.data?.items ?? []
  const total = questionsQuery.data?.total ?? 0

  const pendingCountQuery = useQuery({
    queryKey: ['admin', 'questions-pending-count'],
    queryFn: () => questionBankApi.getQuestions({ page: 1, page_size: 1, status: 'pending' }),
  })
  const pendingCount = pendingCountQuery.data?.total ?? 0

  const [syncedUpdatedAt, setSyncedUpdatedAt] = useState(questionsQuery.dataUpdatedAt)
  if (syncedUpdatedAt !== questionsQuery.dataUpdatedAt) {
    setSyncedUpdatedAt(questionsQuery.dataUpdatedAt)
    setSelectedIds([])
  }

  function invalidateQuestions() {
    void queryClient.invalidateQueries({ queryKey: ['admin', 'questions'] })
    void queryClient.invalidateQueries({ queryKey: ['admin', 'questions-pending-count'] })
  }

  const publishMutation = useMutation({
    mutationFn: (id: number) => questionBankApi.publishQuestion(id),
    onSuccess: (updated, id) => {
      const next = updated as unknown as ReviewQuestion
      setCurrentQuestion((prev) => (prev && prev.id === id ? { ...prev, ...next } : prev))
      toast.success('发布成功')
      setPublishTarget(null)
      invalidateQuestions()
    },
    onError: (error) => {
      toast.error(apiErrorMessage(error, '发布失败'))
      setPublishTarget(null)
    },
  })

  const rejectMutation = useMutation({
    mutationFn: async (variables: { ids: number[]; reason: string; batch: boolean }) => {
      if (variables.batch) {
        await questionBankApi.batchReject(variables.ids, variables.reason)
        return null
      }
      const updated = await questionBankApi.rejectQuestion(variables.ids[0], variables.reason)
      return updated as unknown as ReviewQuestion
    },
    onSuccess: (updated, variables) => {
      if (updated) {
        setCurrentQuestion((prev) => (prev && prev.id === updated.id ? { ...prev, ...updated } : prev))
      }
      toast.success(variables.batch ? '批量驳回成功' : '已驳回')
      if (variables.batch) setSelectedIds([])
      invalidateQuestions()
    },
    onError: (error) => toast.error(apiErrorMessage(error, '驳回失败')),
  })

  const batchPublishMutation = useMutation({
    mutationFn: (ids: number[]) => questionBankApi.batchPublish(ids),
    onSuccess: () => {
      toast.success('批量发布成功')
      setSelectedIds([])
      setBatchPublishOpen(false)
      invalidateQuestions()
    },
    onError: (error) => {
      toast.error(apiErrorMessage(error, '批量发布失败'))
      setBatchPublishOpen(false)
    },
  })

  const visibilityMutation = useMutation({
    mutationFn: (variables: { id: number; visible: boolean }) =>
      questionBankApi.setPublicVisibility(variables.id, variables.visible),
    onSuccess: (eligibility, variables) => {
      setCurrentQuestion((prev) =>
        prev && prev.id === variables.id && prev.public_state
          ? {
              ...prev,
              public_state: { ...prev.public_state, public_visibility: variables.visible, eligibility },
            }
          : prev
      )
      void queryClient.invalidateQueries({ queryKey: ['admin', 'questions'] })
      toast.success(variables.visible ? '已允许公开' : '已关闭公开')
    },
    onError: (error) => toast.error(apiErrorMessage(error, '修改题目公开开关失败')),
  })

  function viewDetail(row: ReviewQuestion) {
    setCurrentQuestion(row)
    setDetailOpen(true)
  }

  function openRejectSingle(row: ReviewQuestion) {
    setRejectTarget({ mode: 'single', id: row.id })
  }

  function openBatchReject() {
    if (selectedIds.length === 0) return
    setRejectTarget({ mode: 'batch' })
  }

  function handleAction(cmd: string, row: ReviewQuestion) {
    if (cmd === 'view') viewDetail(row)
    else if (cmd === 'publish') setPublishTarget(row)
    else if (cmd === 'reject') openRejectSingle(row)
  }

  function applyKeyword() {
    const trimmed = keywordInput.trim()
    if (trimmed === keywordParam) void questionsQuery.refetch()
    else setParams({ keyword: trimmed || null })
  }

  function toggleSelect(id: number, checked: boolean) {
    setSelectedIds((prev) => (checked ? (prev.includes(id) ? prev : [...prev, id]) : prev.filter((item) => item !== id)))
  }

  function toggleSelectAll(checked: boolean) {
    setSelectedIds(checked ? questions.map((question) => question.id) : [])
  }

  const allSelected = questions.length > 0 && questions.every((question) => selectedIds.includes(question.id))
  const someSelected = questions.some((question) => selectedIds.includes(question.id))

  const columns: DataTableColumn<ReviewQuestion>[] = [
    {
      id: 'select',
      header: (
        <Checkbox
          checked={allSelected ? true : someSelected ? 'indeterminate' : false}
          onCheckedChange={(checked) => toggleSelectAll(checked === true)}
          aria-label='全选当前页'
        />
      ),
      className: 'w-10',
      cell: (row) => (
        <Checkbox
          checked={selectedIds.includes(row.id)}
          onCheckedChange={(checked) => toggleSelect(row.id, checked === true)}
          aria-label={`选择题目 ${row.id}`}
        />
      ),
    },
    {
      id: 'content',
      header: '题干',
      cell: (row) => (
        <button
          type='button'
          className='block w-full max-w-[320px] truncate text-start text-primary underline-offset-2 hover:underline'
          onClick={() => viewDetail(row)}
        >
          {row.content || '查看题目'}
        </button>
      ),
    },
    { id: 'id', header: 'ID', cell: (row) => row.id, className: 'w-16' },
    { id: 'type', header: '题型', cell: (row) => typeMap[row.type] ?? row.type },
    {
      id: 'category',
      header: '分类',
      cell: (row) => {
        const category = row.public_state?.category
        if (!category) return <StatusBadge label='未分类' tone='danger' />
        return (
          <StatusBadge
            label={`${category.name}${category.status === 0 ? '（停用）' : ''}`}
            tone={category.status === 0 ? 'warning' : 'neutral'}
          />
        )
      },
    },
    {
      id: 'status',
      header: '审核状态',
      cell: (row) => {
        const status = describeQuestionStatus(row.status)
        return <StatusBadge label={status.label} tone={status.tone} />
      },
    },
    {
      id: 'eligibility',
      header: '公开资格',
      cell: (row) => <PublicEligibility eligibility={row.public_state?.eligibility} />,
    },
    {
      id: 'actions',
      header: '操作',
      className: 'w-16 text-center',
      cell: (row) => (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant='ghost' size='icon' className='size-8' aria-label='题目操作'>
              <MoreHorizontal />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align='end'>
            <DropdownMenuItem onSelect={() => handleAction('view', row)}>查看</DropdownMenuItem>
            {row.status === 'pending' && (
              <>
                <DropdownMenuItem onSelect={() => handleAction('publish', row)}>发布</DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem variant='destructive' onSelect={() => handleAction('reject', row)}>
                  驳回
                </DropdownMenuItem>
              </>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      ),
    },
  ]

  const toolbar =
    selectedIds.length > 0 && !questionsQuery.isFetching ? (
      <div
        role='status'
        className='flex flex-wrap items-center gap-2 rounded-lg border bg-card p-3 text-sm'
      >
        <span>已选 {selectedIds.length} 道题</span>
        <Button type='button' size='sm' onClick={() => setBatchPublishOpen(true)}>
          批量发布
        </Button>
        <Button type='button' size='sm' variant='destructive' onClick={openBatchReject}>
          批量驳回
        </Button>
      </div>
    ) : undefined

  const pagination = total > 0 ? (
    <PaginationBar
      page={page}
      pageSize={pageSize}
      total={total}
      onPageChange={setPage}
      onPageSizeChange={setPageSize}
    />
  ) : undefined

  return (
    <Page>
      <PageHeader
        title='题库审核'
        actions={
          pendingCount > 0 ? <StatusBadge label={`待审核 ${pendingCount} 题`} tone='warning' /> : undefined
        }
      />

      <div className='flex flex-wrap items-center gap-2'>
        <Select
          value={typeParam || 'all'}
          onValueChange={(value) => setParams({ type: value === 'all' ? null : value })}
        >
          <SelectTrigger className='w-32'><SelectValue placeholder='题型' /></SelectTrigger>
          <SelectContent>
            <SelectGroup>
              <SelectItem value='all'>全部题型</SelectItem>
              {questionTypeOptions.map((option) => (
                <SelectItem key={option.value} value={option.value}>{option.label}</SelectItem>
              ))}
            </SelectGroup>
          </SelectContent>
        </Select>
        <Select
          value={statusParam}
          onValueChange={(value) => setParams({ status: value === 'pending' ? null : value })}
        >
          <SelectTrigger className='w-32'><SelectValue placeholder='状态' /></SelectTrigger>
          <SelectContent>
            <SelectGroup>
              <SelectItem value='all'>全部状态</SelectItem>
              {questionStatusOptions.map((option) => (
                <SelectItem key={option.value} value={option.value}>{option.label}</SelectItem>
              ))}
            </SelectGroup>
          </SelectContent>
        </Select>
        <Select
          value={categoryParam}
          onValueChange={(value) => setParams({ category_id: value === 'all' ? null : value })}
        >
          <SelectTrigger className='w-44'><SelectValue placeholder='培训分类' /></SelectTrigger>
          <SelectContent>
            <SelectGroup>
              {categoryOptions.map((option) => (
                <SelectItem key={option.value} value={option.value}>{option.label}</SelectItem>
              ))}
            </SelectGroup>
          </SelectContent>
        </Select>
        <Input
          value={keywordInput}
          onChange={(event) => setKeywordInput(event.target.value)}
          onKeyDown={(event) => { if (event.key === 'Enter') applyKeyword() }}
          placeholder='搜索题目'
          className='w-full sm:w-52'
        />
        <Button type='button' onClick={applyKeyword}>查询</Button>
      </div>

      {categoriesQuery.isError && (
        <Alert variant='destructive'>
          <AlertTitle>分类加载失败</AlertTitle>
          <AlertDescription>分类筛选暂不可用，请刷新页面重试</AlertDescription>
        </Alert>
      )}

      <DataTable
        rows={questions}
        columns={columns}
        getRowKey={(row) => row.id}
        loading={questionsQuery.isPending}
        error={questionsQuery.error}
        retrying={questionsQuery.isFetching}
        onRetry={() => void questionsQuery.refetch()}
        errorTitle='题目加载失败'
        errorDescription='网络或服务端异常，可重试'
        emptyTitle='暂无题目'
        toolbar={toolbar}
        footer={pagination}
      />

      <QuestionDetailDialog
        open={detailOpen}
        onOpenChange={setDetailOpen}
        question={currentQuestion}
        updatingVisibility={visibilityMutation.isPending}
        onVisibilityChange={(question, visible) =>
          visibilityMutation.mutate({ id: question.id, visible })
        }
        onPublish={(question) => setPublishTarget(question)}
        onReject={openRejectSingle}
      />

      <ConfirmDialog
        open={publishTarget !== null}
        onOpenChange={(next) => { if (!next && !publishMutation.isPending) setPublishTarget(null) }}
        title='确认发布'
        desc={`确定发布题目 #${publishTarget?.id ?? ''}？发布后将按公开资格决定是否计入公开题库。`}
        confirmText='确认发布'
        isLoading={publishMutation.isPending}
        handleConfirm={() => { if (publishTarget) publishMutation.mutate(publishTarget.id) }}
      />

      <ConfirmDialog
        open={batchPublishOpen}
        onOpenChange={(next) => { if (!next && !batchPublishMutation.isPending) setBatchPublishOpen(false) }}
        title='确认批量发布'
        desc={`确定批量发布选中的 ${selectedIds.length} 道题目？`}
        confirmText='确认发布'
        isLoading={batchPublishMutation.isPending}
        handleConfirm={() => batchPublishMutation.mutate([...selectedIds])}
      />

      <RejectReasonDialog
        open={rejectTarget !== null}
        onOpenChange={(next) => { if (!next) setRejectTarget(null) }}
        title='填写驳回理由'
        description={
          rejectTarget?.mode === 'batch'
            ? `确定驳回选中的 ${selectedIds.length} 道题目？讲师将看到此说明。`
            : '请填写驳回理由，讲师将看到此说明'
        }
        onConfirm={async (reason) => {
          if (!rejectTarget) return
          if (rejectTarget.mode === 'batch') {
            await rejectMutation.mutateAsync({ ids: [...selectedIds], reason, batch: true })
          } else {
            await rejectMutation.mutateAsync({ ids: [rejectTarget.id], reason, batch: false })
          }
        }}
      />
    </Page>
  )
}
