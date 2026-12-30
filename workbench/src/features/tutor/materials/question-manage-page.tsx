import { Fragment, useEffect, useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useNavigate } from '@tanstack/react-router'
import { MoreHorizontal, Plus } from 'lucide-react'
import { toast } from 'sonner'
import { apiErrorMessage } from '@/api/client'
import { questionBankApi, type QuestionsQuery } from '@/api/questionBank'
import { credentialApi } from '@/api/credential'
import { trainingApi, type TrainingCategoryFilter } from '@/api/training'
import { useAuthStore } from '@/stores/auth-store'
import { useListState } from '@/hooks/use-list-state'
import { Page, PageHeader } from '@/components/page'
import { SectionCard } from '@/components/section-card'
import { DataTable, type DataTableColumn } from '@/components/data-table'
import { PaginationBar } from '@/components/pagination-bar'
import { StatusBadge } from '@/components/status-badge'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { PublicEligibility } from './public-eligibility'
import { QuestionDetailDialog } from './question-detail-dialog'
import { QuestionRejectDialog } from './question-reject-dialog'
import { QuestionManageFilters } from './question-manage-filters'
import {
  categoryLabel,
  categoryOptions,
  describeQuestionStatus,
  questionTypeLabel,
  type TutorQuestion
} from './helpers'

type ManageAction =
  | { kind: 'submit'; id: number }
  | { kind: 'delete'; id: number }
  | { kind: 'publish'; id: number }
  | { kind: 'batchPublish'; ids: number[] }
  | { kind: 'reject'; id: number; reason: string }
  | { kind: 'batchReject'; ids: number[]; reason: string }

type ConfirmState = { action: ManageAction; title: string; desc: string; destructive?: boolean }
type RejectTarget = { kind: 'single'; id: number } | { kind: 'batch'; ids: number[] }
type RowActionKey = 'view' | 'edit' | 'review' | 'publish' | 'reject' | 'delete'
interface RowActionItem { key: RowActionKey; label: string; destructive?: boolean; divided?: boolean }

export function TutorQuestionManagePage() {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const { page, pageSize, get, setParams, setPage, setPageSize } = useListState({ defaultPageSize: 10 })
  const categoryId = get('category_id') || 'all'
  const credentialId = get('credential_id')
  const typeFilter = get('type')
  const statusFilter = get('status')
  const keyword = get('keyword')
  const mineOnly = get('mine') === '1'
  const [keywordDraft, setKeywordDraft] = useState(keyword)
  const currentUserId = useAuthStore((state) => state.profile?.user_id ?? 0)
  const canReview = useAuthStore((state) => state.hasCapability('question.review'))

  useEffect(() => { setKeywordDraft(keyword) }, [keyword])

  const categoriesQuery = useQuery({
    queryKey: ['tutor-materials', 'categories'],
    queryFn: async () => (await trainingApi.getCategories()).categories || []
  })
  const credentialsQuery = useQuery({
    queryKey: ['tutor-materials', 'credentials'],
    queryFn: async () => (await credentialApi.listCredentials()).credentials || []
  })
  const credentials = useMemo(() => credentialsQuery.data ?? [], [credentialsQuery.data])
  const categories = useMemo(
    () => (categoriesQuery.data ?? []).filter((category) => category.status !== 0),
    [categoriesQuery.data]
  )
  const categorySelectOptions = useMemo(() => categoryOptions(categories, '全部培训分类'), [categories])
  const categoryValue = categorySelectOptions.some((option) => option.value === categoryId) ? categoryId : 'all'
  const credentialValue = credentialId && credentials.some((item) => String(item.id) === credentialId) ? credentialId : 'all'

  const categoryFilter: TrainingCategoryFilter = categoryId === 'legacy'
    ? 'legacy'
    : categoryId === 'all' || !Number(categoryId)
      ? 'all'
      : Number(categoryId)

  const query = useQuery({
    queryKey: ['tutor-materials', 'question-manage', { page, pageSize, categoryFilter, credentialId, typeFilter, statusFilter, keyword, mineOnly, currentUserId }],
    queryFn: async () => {
      const params: QuestionsQuery = {
        page,
        page_size: pageSize,
        sort: 'id_asc',
        category_id: categoryFilter
      }
      if (typeFilter) params.type = typeFilter
      if (statusFilter) params.status = statusFilter
      if (keyword) params.keyword = keyword
      if (credentialId) params.credential_id = Number(credentialId)
      if (mineOnly && currentUserId > 0) params.created_by = currentUserId
      const res = await questionBankApi.getQuestions(params)
      return { total: res.total, items: res.items as unknown as TutorQuestion[] }
    },
    placeholderData: (previous) => previous
  })
  const questions = query.data?.items ?? []
  const total = query.data?.total ?? 0

  const hasFilters =
    categoryId !== 'all' ||
    credentialId !== '' ||
    typeFilter !== '' ||
    statusFilter !== '' ||
    keyword.trim() !== '' ||
    mineOnly

  const [selectedIds, setSelectedIds] = useState<number[]>([])
  const [currentQuestion, setCurrentQuestion] = useState<TutorQuestion | null>(null)
  const [detailOpen, setDetailOpen] = useState(false)
  const [confirmState, setConfirmState] = useState<ConfirmState | null>(null)
  const [rejectTarget, setRejectTarget] = useState<RejectTarget | null>(null)

  useEffect(() => { setSelectedIds([]) }, [query.data])

  const actionMutation = useMutation({
    mutationFn: async (action: ManageAction) => {
      if (action.kind === 'submit') return questionBankApi.submitQuestion(action.id)
      if (action.kind === 'delete') return questionBankApi.deleteQuestion(action.id)
      if (action.kind === 'publish') return questionBankApi.publishQuestion(action.id)
      if (action.kind === 'batchPublish') return questionBankApi.batchPublish(action.ids)
      if (action.kind === 'reject') return questionBankApi.rejectQuestion(action.id, action.reason)
      return questionBankApi.batchReject(action.ids, action.reason)
    },
    onSuccess: (_data, action) => {
      if (action.kind === 'submit') toast.success('已提交审核')
      else if (action.kind === 'delete') toast.success('删除成功')
      else if (action.kind === 'publish') toast.success('发布成功')
      else if (action.kind === 'batchPublish') toast.success('批量发布成功')
      else if (action.kind === 'reject') toast.success('已驳回')
      else toast.success('批量驳回成功')
      if (action.kind === 'batchPublish' || action.kind === 'batchReject') setSelectedIds([])
      if (action.kind === 'delete' && currentQuestion?.id === action.id) {
        setDetailOpen(false)
        setCurrentQuestion(null)
      }
      void queryClient.invalidateQueries({ queryKey: ['tutor-materials', 'question-manage'] })
    },
    onError: (error) => toast.error(apiErrorMessage(error, '操作失败'))
  })

  function submitKeyword() {
    setParams({ keyword: keywordDraft.trim() || null })
  }

  function resetFilters() {
    setKeywordDraft('')
    setParams({ category_id: null, credential_id: null, type: null, status: null, keyword: null, mine: null })
  }

  function viewDetail(row: TutorQuestion) {
    setCurrentQuestion(row)
    setDetailOpen(true)
  }

  function submitForReview(row: TutorQuestion) {
    setConfirmState({
      action: { kind: 'submit', id: row.id },
      title: '提示',
      desc: '确定提交该题目给管理员审核？'
    })
  }

  function askDelete(row: TutorQuestion) {
    setConfirmState({ action: { kind: 'delete', id: row.id }, title: '提示', desc: '确定删除此题目？', destructive: true })
  }

  function askPublish(row: TutorQuestion) {
    setConfirmState({
      action: { kind: 'publish', id: row.id },
      title: '确认发布',
      desc: `确定发布题目 #${row.id}？发布后将按公开资格决定是否计入公开题库。`
    })
  }

  function askBatchPublish() {
    if (selectedIds.length === 0) return
    setConfirmState({
      action: { kind: 'batchPublish', ids: [...selectedIds] },
      title: '确认批量发布',
      desc: `确定批量发布选中的 ${selectedIds.length} 道题目？`
    })
  }

  function openReject(target: RejectTarget) {
    setRejectTarget(target)
  }

  function submitReject(reason: string) {
    if (!rejectTarget) return
    const action: ManageAction = rejectTarget.kind === 'batch'
      ? { kind: 'batchReject', ids: rejectTarget.ids, reason }
      : { kind: 'reject', id: rejectTarget.id, reason }
    actionMutation.mutate(action, { onSuccess: () => setRejectTarget(null) })
  }

  function handleRowAction(action: RowActionKey, row: TutorQuestion) {
    if (action === 'view') viewDetail(row)
    else if (action === 'edit') navigate({ href: `/training/tutor/question-create?id=${row.id}` })
    else if (action === 'review') submitForReview(row)
    else if (action === 'publish') askPublish(row)
    else if (action === 'reject') openReject({ kind: 'single', id: row.id })
    else if (action === 'delete') askDelete(row)
  }

  function actionItems(row: TutorQuestion): RowActionItem[] {
    const items: RowActionItem[] = [
      { key: 'view', label: '查看' },
      { key: 'edit', label: '编辑' }
    ]
    if (row.status === 'draft') items.push({ key: 'review', label: '提交审核' })
    if (canReview && row.status === 'pending') {
      items.push({ key: 'publish', label: '发布' }, { key: 'reject', label: '驳回' })
    }
    items.push({ key: 'delete', label: '删除', destructive: true, divided: true })
    return items
  }

  function toggleRow(id: number, checked: boolean) {
    setSelectedIds((previous) => {
      if (checked) return previous.includes(id) ? previous : [...previous, id]
      return previous.filter((item) => item !== id)
    })
  }

  const allSelected = questions.length > 0 && questions.every((question) => selectedIds.includes(question.id))
  const someSelected = questions.some((question) => selectedIds.includes(question.id))

  const columns: DataTableColumn<TutorQuestion>[] = [
    ...(canReview ? [{
      id: 'select',
      header: (
        <Checkbox
          aria-label='选择本页全部题目'
          checked={allSelected ? true : someSelected ? 'indeterminate' : false}
          onCheckedChange={(checked) => setSelectedIds(checked === true ? questions.map((question) => question.id) : [])}
        />
      ),
      cell: (row: TutorQuestion) => (
        <Checkbox
          aria-label={`选择题目 #${row.id}`}
          checked={selectedIds.includes(row.id)}
          onCheckedChange={(checked) => toggleRow(row.id, checked === true)}
        />
      ),
      headerClassName: 'w-10',
      className: 'w-10'
    }] : []),
    { id: 'id', header: 'ID', cell: (row) => row.id, headerClassName: 'w-16' },
    { id: 'type', header: '题型', cell: (row) => questionTypeLabel(row.type) },
    {
      id: 'category',
      header: '培训分类',
      cell: (row) => (
        <StatusBadge
          label={categoryLabel(row.public_state?.category)}
          tone={row.public_state?.category ? 'info' : 'danger'}
        />
      )
    },
    {
      id: 'credential',
      header: '证件',
      cell: (row) => credentials.find((item) => item.id === row.credential_id)?.name || '—'
    },
    {
      id: 'creator',
      header: '创建者',
      cell: (row) => {
        if (row.created_by == null) return <StatusBadge label='历史题' tone='neutral' />
        if (row.created_by === currentUserId) return <StatusBadge label='我' tone='success' />
        return <span className='text-muted-foreground'>其他讲师</span>
      }
    },
    {
      id: 'content',
      header: '题干',
      cell: (row) => <span className='block max-w-[420px] truncate' title={row.content}>{row.content}</span>
    },
    {
      id: 'status',
      header: '审核状态',
      cell: (row) => {
        const descriptor = describeQuestionStatus(row)
        const badge = <StatusBadge label={descriptor.label} tone={descriptor.tone} />
        if (row.status === 'draft' && row.reject_reason) {
          return (
            <Tooltip>
              <TooltipTrigger asChild><span>{badge}</span></TooltipTrigger>
              <TooltipContent>驳回理由：{row.reject_reason}</TooltipContent>
            </Tooltip>
          )
        }
        return badge
      }
    },
    {
      id: 'public',
      header: '公开题库',
      cell: (row) => <PublicEligibility eligibility={row.public_state?.eligibility} showReasons />
    },
    {
      id: 'actions',
      header: '操作',
      headerClassName: 'text-center',
      className: 'text-center',
      cell: (row) => (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant='ghost' size='icon' className='size-8' aria-label={`题目 #${row.id} 操作`}>
              <MoreHorizontal />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align='end'>
            {actionItems(row).map((item) => item.divided ? (
              <Fragment key={item.key}>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  variant={item.destructive ? 'destructive' : 'default'}
                  onSelect={() => handleRowAction(item.key, row)}
                >
                  {item.label}
                </DropdownMenuItem>
              </Fragment>
            ) : (
              <DropdownMenuItem key={item.key} onSelect={() => handleRowAction(item.key, row)}>
                {item.label}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      )
    }
  ]

  return (
    <Page>
      <PageHeader
        title='题库管理'
        description={total > 0 ? `共 ${total} 道题目` : undefined}
        actions={(
          <Button onClick={() => navigate({ href: '/training/tutor/question-create' })}>
            <Plus data-icon='inline-start' /> 新增题目
          </Button>
        )}
      />

      <SectionCard>
        <QuestionManageFilters
          categoryValue={categoryValue}
          categoryOptions={categorySelectOptions}
          onCategoryChange={(value) => setParams({ category_id: value === 'all' ? null : value })}
          credentialValue={credentialValue}
          credentials={credentials}
          onCredentialChange={(value) => setParams({ credential_id: value === 'all' ? null : value })}
          typeFilter={typeFilter}
          onTypeChange={(value) => setParams({ type: value === 'all' ? null : value })}
          statusFilter={statusFilter}
          onStatusChange={(value) => setParams({ status: value === 'all' ? null : value })}
          keywordDraft={keywordDraft}
          onKeywordChange={setKeywordDraft}
          onKeywordSubmit={submitKeyword}
          hasFilters={hasFilters}
          onReset={resetFilters}
          mineOnly={mineOnly}
          onMineChange={(checked) => setParams({ mine: checked ? '1' : null })}
        />
      </SectionCard>

      {canReview && selectedIds.length > 0 && (
        <div className='flex flex-wrap items-center gap-2 rounded-lg border bg-muted/40 px-3 py-2 text-sm' role='status'>
          <span>已选 {selectedIds.length} 道题</span>
          <Button size='sm' onClick={askBatchPublish}>批量发布</Button>
          <Button size='sm' variant='destructive' onClick={() => openReject({ kind: 'batch', ids: [...selectedIds] })}>批量驳回</Button>
        </div>
      )}

      <DataTable
        rows={questions}
        columns={columns}
        getRowKey={(row) => row.id}
        loading={query.isPending}
        error={query.isError ? query.error : undefined}
        errorTitle='题目加载失败'
        errorDescription='网络或服务端异常，可重试'
        onRetry={() => void query.refetch()}
        retrying={query.isFetching && !query.isPending}
        emptyTitle='暂无题目'
        emptyDescription={hasFilters ? '当前筛选条件下没有匹配的题目' : '还没有创建任何题目'}
        emptyAction={hasFilters ? (
          <Button variant='outline' size='sm' onClick={resetFilters}>清空筛选</Button>
        ) : (
          <Button size='sm' onClick={() => navigate({ href: '/training/tutor/question-create' })}>新增题目</Button>
        )}
        footer={total > 0 ? (
          <PaginationBar
            page={page}
            pageSize={pageSize}
            total={total}
            onPageChange={setPage}
            onPageSizeChange={setPageSize}
          />
        ) : undefined}
      />

      <QuestionDetailDialog question={currentQuestion} open={detailOpen} onOpenChange={setDetailOpen} />

      <ConfirmDialog
        open={confirmState !== null}
        onOpenChange={(open) => { if (!open && !actionMutation.isPending) setConfirmState(null) }}
        title={confirmState?.title ?? '确认操作'}
        desc={confirmState?.desc ?? ''}
        confirmText='确定'
        cancelBtnText='取消'
        destructive={confirmState?.destructive}
        isLoading={actionMutation.isPending}
        handleConfirm={() => {
          if (!confirmState) return
          actionMutation.mutate(confirmState.action, { onSettled: () => setConfirmState(null) })
        }}
      />

      <QuestionRejectDialog
        open={rejectTarget !== null}
        submitting={actionMutation.isPending}
        onCancel={() => setRejectTarget(null)}
        onSubmit={submitReject}
      />
    </Page>
  )
}