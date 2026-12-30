import { useEffect, useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Plus } from 'lucide-react'
import { toast } from 'sonner'
import { apiErrorMessage } from '@/api/client'
import { trainingApi, type QuestionTag } from '@/api/training'
import { questionBankApi, type QuestionsQuery } from '@/api/questionBank'
import { useListState } from '@/hooks/use-list-state'
import { cn } from '@/lib/utils'
import { Page, PageHeader } from '@/components/page'
import { SectionCard } from '@/components/section-card'
import { DataTable, type DataTableColumn } from '@/components/data-table'
import { PaginationBar } from '@/components/pagination-bar'
import { StatusBadge } from '@/components/status-badge'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { EmptyState, PageError, TableSkeleton } from '@/components/feedback-states'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Checkbox } from '@/components/ui/checkbox'
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { QUESTION_TYPE_OPTIONS, questionTypeLabel } from './helpers'
import { TagFormDialog } from './tag-form-dialog'
import { QuestionTagAssignDialog } from './question-tag-assign-dialog'
import type { Question } from '@/types/question'

export function TutorQuestionTagsPage() {
  const queryClient = useQueryClient()
  const { page, pageSize, get, setParams, setPage, setPageSize } = useListState({ defaultPageSize: 10 })
  const keyword = get('keyword')
  const typeFilter = get('type')
  const rawTagId = get('tag_id')
  const parsedTagId = Number(rawTagId)
  const currentTagId = rawTagId && Number.isFinite(parsedTagId) && parsedTagId > 0 ? parsedTagId : null
  const [keywordDraft, setKeywordDraft] = useState(keyword)

  useEffect(() => { setKeywordDraft(keyword) }, [keyword])

  const tagsQuery = useQuery({
    queryKey: ['tutor-materials', 'question-tags'],
    queryFn: async () => (await trainingApi.getQuestionTags()).tags || []
  })
  const tags = tagsQuery.data ?? []
  const tagOptions = useMemo(() => tags.map((tag) => ({ id: tag.id, name: tag.name })), [tags])
  const currentTagName = tags.find((tag) => tag.id === currentTagId)?.name || ''

  const query = useQuery({
    queryKey: ['tutor-materials', 'question-tags-questions', { page, pageSize, currentTagId, typeFilter, keyword }],
    queryFn: async () => {
      const params: QuestionsQuery = { page, page_size: pageSize }
      if (currentTagId) params.tag_id = currentTagId
      if (keyword) params.keyword = keyword
      if (typeFilter) params.type = typeFilter
      return questionBankApi.getQuestions(params)
    },
    placeholderData: (previous) => previous
  })
  const questions = query.data?.items ?? []
  const total = query.data?.total ?? 0

  const [selectedIds, setSelectedIds] = useState<number[]>([])
  const [tagDialogOpen, setTagDialogOpen] = useState(false)
  const [editingTag, setEditingTag] = useState<QuestionTag | null>(null)
  const [deletingTag, setDeletingTag] = useState<QuestionTag | null>(null)
  const [assignIds, setAssignIds] = useState<number[] | null>(null)

  useEffect(() => { setSelectedIds([]) }, [query.data])

  const deleteMutation = useMutation({
    mutationFn: (tag: QuestionTag) => trainingApi.deleteQuestionTag(tag.id),
    onSuccess: (_data, tag) => {
      toast.success('标签已删除')
      if (currentTagId === tag.id) setParams({ tag_id: null })
      void queryClient.invalidateQueries({ queryKey: ['tutor-materials', 'question-tags'] })
      void queryClient.invalidateQueries({ queryKey: ['tutor-materials', 'public-tags'] })
      void queryClient.invalidateQueries({ queryKey: ['tutor-materials', 'question-tags-questions'] })
    },
    onError: (error) => toast.error(apiErrorMessage(error, '删除标签失败'))
  })

  const hasQuestionFilters = Boolean(currentTagId || typeFilter || keyword.trim())

  function submitKeyword() {
    setParams({ keyword: keywordDraft.trim() || null })
  }

  function selectTag(tagId: number) {
    setParams({ tag_id: currentTagId === tagId ? null : tagId })
  }

  function openCreateTag() {
    setEditingTag(null)
    setTagDialogOpen(true)
  }

  function openEditTag(tag: QuestionTag) {
    setEditingTag(tag)
    setTagDialogOpen(true)
  }

  function openAssign(ids: number[]) {
    if (ids.length === 0) return
    setAssignIds([...ids])
  }

  function toggleRow(id: number, checked: boolean) {
    setSelectedIds((previous) => {
      if (checked) return previous.includes(id) ? previous : [...previous, id]
      return previous.filter((item) => item !== id)
    })
  }

  const allSelected = questions.length > 0 && questions.every((question) => selectedIds.includes(question.id))
  const someSelected = questions.some((question) => selectedIds.includes(question.id))

  const columns: DataTableColumn<Question>[] = [
    {
      id: 'select',
      header: (
        <Checkbox
          aria-label='选择本页全部题目'
          checked={allSelected ? true : someSelected ? 'indeterminate' : false}
          onCheckedChange={(checked) => setSelectedIds(checked === true ? questions.map((question) => question.id) : [])}
        />
      ),
      cell: (row) => (
        <Checkbox
          aria-label={`选择题目 #${row.id}`}
          checked={selectedIds.includes(row.id)}
          onCheckedChange={(checked) => toggleRow(row.id, checked === true)}
        />
      ),
      headerClassName: 'w-10',
      className: 'w-10'
    },
    { id: 'id', header: 'ID', cell: (row) => row.id, headerClassName: 'w-16' },
    { id: 'type', header: '题型', cell: (row) => questionTypeLabel(row.type) },
    {
      id: 'content',
      header: '题干',
      cell: (row) => <span className='block max-w-[420px] truncate' title={row.content}>{row.content}</span>
    },
    {
      id: 'tags',
      header: '标签',
      cell: (row) => row.tags && row.tags.length > 0 ? (
        <div className='flex flex-wrap gap-1'>
          {row.tags.map((tag) => <StatusBadge key={tag.id} label={tag.name} tone='info' />)}
        </div>
      ) : (
        <span className='text-xs text-muted-foreground'>未打标</span>
      )
    },
    {
      id: 'actions',
      header: '操作',
      headerClassName: 'text-center',
      className: 'text-center',
      cell: (row) => (
        <Button variant='link' size='sm' className='h-auto p-0' onClick={() => openAssign([row.id])}>打标</Button>
      )
    }
  ]

  return (
    <Page>
      <PageHeader
        title='题库标签管理'
        actions={(
          <Button onClick={openCreateTag}>
            <Plus data-icon='inline-start' /> 新增标签
          </Button>
        )}
      />

      <div className='grid items-start gap-5 lg:grid-cols-12'>
        <div className='lg:col-span-4'>
          <SectionCard
            title='考点标签'
            actions={<StatusBadge label={String(tags.length)} tone='info' />}
          >
            {tagsQuery.isPending ? (
              <TableSkeleton rows={5} columns={1} />
            ) : tagsQuery.isError ? (
              <PageError
                title='标签加载失败'
                description='请稍后重试。'
                onRetry={() => void tagsQuery.refetch()}
                retrying={tagsQuery.isFetching}
              />
            ) : tags.length === 0 ? (
              <EmptyState title='暂无标签' />
            ) : (
              <div className='flex max-h-[640px] flex-col overflow-y-auto'>
                {tags.map((tag) => (
                  <div
                    key={tag.id}
                    className={cn(
                      'flex items-center gap-2 rounded-md border-b px-3 py-2.5 last:border-b-0',
                      currentTagId === tag.id ? 'bg-muted' : 'hover:bg-muted/50'
                    )}
                  >
                    <button
                      type='button'
                      className='flex min-w-0 flex-1 items-center gap-2 text-left'
                      onClick={() => selectTag(tag.id)}
                    >
                      <span className='truncate text-sm font-medium'>{tag.name}</span>
                      <span className='shrink-0 text-xs text-muted-foreground'>{tag.question_count ?? 0} 题</span>
                    </button>
                    <div className='flex shrink-0 items-center gap-2'>
                      <Button variant='link' size='sm' className='h-auto p-0 text-xs' onClick={() => openEditTag(tag)}>编辑</Button>
                      <Button
                        variant='link'
                        size='sm'
                        className='h-auto p-0 text-xs text-destructive'
                        onClick={() => setDeletingTag(tag)}
                      >
                        删除
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </SectionCard>
        </div>

        <div className='lg:col-span-8'>
          <SectionCard
            title={currentTagId ? `打标「${currentTagName}」下的题目` : '全部题目 · 选择题目并指定标签'}
          >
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
              emptyDescription={hasQuestionFilters ? '当前筛选条件下没有匹配的题目' : '还没有题目'}
              toolbar={(
                <>
                  <Input
                    value={keywordDraft}
                    onChange={(event) => setKeywordDraft(event.target.value)}
                    onKeyDown={(event) => { if (event.key === 'Enter') submitKeyword() }}
                    placeholder='搜索题干'
                    className='w-[220px]'
                    aria-label='搜索题干'
                  />
                  <Select value={typeFilter || 'all'} onValueChange={(value) => setParams({ type: value === 'all' ? null : value })}>
                    <SelectTrigger className='w-[130px]' aria-label='题型'>
                      <SelectValue placeholder='题型' />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectGroup>
                        <SelectItem value='all'>全部题型</SelectItem>
                        {QUESTION_TYPE_OPTIONS.map((option) => (
                          <SelectItem key={option.value} value={option.value}>{option.label}</SelectItem>
                        ))}
                      </SelectGroup>
                    </SelectContent>
                  </Select>
                  <Button onClick={submitKeyword}>查询</Button>
                  {selectedIds.length > 0 && (
                    <Button variant='secondary' onClick={() => openAssign(selectedIds)}>
                      批量打标 ({selectedIds.length})
                    </Button>
                  )}
                </>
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
          </SectionCard>
        </div>
      </div>

      <TagFormDialog open={tagDialogOpen} tag={editingTag} onOpenChange={setTagDialogOpen} />
      <QuestionTagAssignDialog
        open={assignIds !== null}
        questionIds={assignIds ?? []}
        tagOptions={tagOptions}
        onOpenChange={(open) => { if (!open) setAssignIds(null) }}
        onAssigned={() => setSelectedIds([])}
      />
      <ConfirmDialog
        open={deletingTag !== null}
        onOpenChange={(open) => { if (!open && !deleteMutation.isPending) setDeletingTag(null) }}
        title='删除标签'
        desc='删除标签不会删除题目，仅解除关联，确定？'
        confirmText='删除'
        cancelBtnText='取消'
        destructive
        isLoading={deleteMutation.isPending}
        handleConfirm={() => {
          if (!deletingTag) return
          deleteMutation.mutate(deletingTag, { onSettled: () => setDeletingTag(null) })
        }}
      />
    </Page>
  )
}