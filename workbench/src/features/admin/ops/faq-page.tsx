import { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { MoreHorizontal, Plus, RefreshCw } from 'lucide-react'
import { toast } from 'sonner'
import { apiErrorMessage } from '@/api/client'
import {
  faqApi,
  type AdminFaqCategory,
  type AdminFaqCategoryPayload,
  type AdminFaqEntry,
  type AdminFaqEntryPayload,
} from '@/api/faq'
import { useListState } from '@/hooks/use-list-state'
import { Page, PageHeader } from '@/components/page'
import { DataTable, type DataTableColumn } from '@/components/data-table'
import { StatusBadge } from '@/components/status-badge'
import { Button } from '@/components/ui/button'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { ActionConfirmDialog, useActionConfirm } from './confirm-action'
import { CategoryFormDialog, EntryFormDialog } from './faq-dialogs'

export function FaqManagePage() {
  const list = useListState({ defaultPageSize: 100 })
  const queryClient = useQueryClient()
  const confirm = useActionConfirm()
  const tab = list.get('tab') === 'entries' ? 'entries' : 'categories'
  const rawCategory = list.get('category', 'all')
  const categoryFilter = /^\d+$/.test(rawCategory) ? rawCategory : 'all'
  const [categoryDialog, setCategoryDialog] = useState<{ editing: AdminFaqCategory | null } | null>(null)
  const [entryDialog, setEntryDialog] = useState<{ editing: AdminFaqEntry | null } | null>(null)

  const categoriesQuery = useQuery({
    queryKey: ['admin-faq-categories'],
    queryFn: async () => (await faqApi.adminListCategories())?.categories ?? [],
  })
  const entriesQuery = useQuery({
    queryKey: ['admin-faq-entries', categoryFilter],
    queryFn: async () =>
      (await faqApi.adminListEntries(categoryFilter === 'all' ? undefined : { category_id: Number(categoryFilter) }))?.entries ?? [],
    placeholderData: (previous) => previous,
  })

  const categories = categoriesQuery.data ?? []
  const entries = entriesQuery.data ?? []
  const queryError = categoriesQuery.error ?? (tab === 'entries' ? entriesQuery.error : null)
  const isLoading = categoriesQuery.isPending || (tab === 'entries' && entriesQuery.isPending)
  const retrying = categoriesQuery.isFetching || (tab === 'entries' && entriesQuery.isFetching)
  const activeFetching = categoriesQuery.isFetching || entriesQuery.isFetching

  function retry() {
    void categoriesQuery.refetch()
    void entriesQuery.refetch()
  }

  function invalidateFaq() {
    return Promise.all([
      queryClient.invalidateQueries({ queryKey: ['admin-faq-categories'] }),
      queryClient.invalidateQueries({ queryKey: ['admin-faq-entries'] }),
    ])
  }

  function openCreate() {
    if (tab === 'categories') setCategoryDialog({ editing: null })
    else setEntryDialog({ editing: null })
  }

  async function submitCategory(payload: AdminFaqCategoryPayload) {
    const editing = categoryDialog?.editing ?? null
    if (editing) await faqApi.adminUpdateCategory(editing.id, payload)
    else await faqApi.adminCreateCategory(payload)
    toast.success('已保存')
    setCategoryDialog(null)
    await invalidateFaq()
  }

  async function submitEntry(payload: AdminFaqEntryPayload) {
    const editing = entryDialog?.editing ?? null
    if (editing) await faqApi.adminUpdateEntry(editing.id, payload)
    else await faqApi.adminCreateEntry(payload)
    toast.success('已保存')
    setEntryDialog(null)
    await invalidateFaq()
  }

  function deleteCategory(row: AdminFaqCategory) {
    confirm.setPending({
      title: '删除分类',
      description: `确定删除分类「${row.title}」？其下 ${row.entry_count} 条条目会一并删除，且不可恢复。`,
      confirmText: '删除',
      destructive: true,
      action: async () => {
        await faqApi.adminDeleteCategory(row.id)
        toast.success('已删除')
        await invalidateFaq()
      },
    })
  }

  function deleteEntry(row: AdminFaqEntry) {
    confirm.setPending({
      title: '删除条目',
      description: `确定删除条目「${row.question}」？`,
      confirmText: '删除',
      destructive: true,
      action: async () => {
        await faqApi.adminDeleteEntry(row.id)
        toast.success('已删除')
        await invalidateFaq()
      },
    })
  }

  const categoryColumns: DataTableColumn<AdminFaqCategory>[] = [
    { id: 'code', header: '标识', cell: (row) => row.code, className: 'w-40' },
    { id: 'title', header: '名称', cell: (row) => row.title },
    { id: 'sort_order', header: '排序', cell: (row) => row.sort_order, className: 'w-20 text-center' },
    {
      id: 'enabled',
      header: '状态',
      className: 'w-24',
      cell: (row) => <StatusBadge label={row.enabled ? '启用' : '停用'} tone={row.enabled ? 'success' : 'neutral'} />,
    },
    { id: 'entry_count', header: '条目数', cell: (row) => row.entry_count, className: 'w-20 text-center' },
    {
      id: 'actions',
      header: '操作',
      className: 'w-20 text-center',
      cell: (row) => (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant='ghost' size='icon' className='size-8' aria-label='操作'><MoreHorizontal /></Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align='end'>
            <DropdownMenuItem onSelect={() => setCategoryDialog({ editing: row })}>编辑</DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem variant='destructive' onSelect={() => deleteCategory(row)}>删除</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      ),
    },
  ]

  const entryColumns: DataTableColumn<AdminFaqEntry>[] = [
    { id: 'category_code', header: '分类', cell: (row) => row.category_code, className: 'w-36' },
    { id: 'question', header: '问题', cell: (row) => <span className='block max-w-96 truncate' title={row.question}>{row.question}</span> },
    { id: 'sort_order', header: '排序', cell: (row) => row.sort_order, className: 'w-20 text-center' },
    {
      id: 'published',
      header: '状态',
      className: 'w-24',
      cell: (row) => <StatusBadge label={row.published ? '已发布' : '停用'} tone={row.published ? 'success' : 'neutral'} />,
    },
    {
      id: 'actions',
      header: '操作',
      className: 'w-20 text-center',
      cell: (row) => (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant='ghost' size='icon' className='size-8' aria-label='操作'><MoreHorizontal /></Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align='end'>
            <DropdownMenuItem onSelect={() => setEntryDialog({ editing: row })}>编辑</DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem variant='destructive' onSelect={() => deleteEntry(row)}>删除</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      ),
    },
  ]

  return (
    <Page>
      <PageHeader
        title='帮助中心管理'
        actions={
          <>
            <Button variant='outline' size='sm' onClick={retry} disabled={activeFetching}>
              <RefreshCw className={activeFetching ? 'animate-spin' : ''} />刷新
            </Button>
            <Button size='sm' onClick={openCreate}>
              <Plus />{tab === 'categories' ? '新建分类' : '新建条目'}
            </Button>
          </>
        }
      />

      <Tabs value={tab} onValueChange={(value) => list.setParams({ tab: value === 'entries' ? 'entries' : null })}>
        <TabsList>
          <TabsTrigger value='categories'>分类</TabsTrigger>
          <TabsTrigger value='entries'>条目</TabsTrigger>
        </TabsList>
      </Tabs>

      {tab === 'categories' ? (
        <DataTable<AdminFaqCategory>
          rows={categories}
          columns={categoryColumns}
          getRowKey={(row) => row.id}
          loading={isLoading}
          error={queryError}
          errorTitle='帮助中心管理数据加载失败'
          errorDescription={queryError ? apiErrorMessage(queryError, '网络或服务端异常，可重试') : undefined}
          onRetry={retry}
          retrying={retrying}
          emptyTitle='暂无分类'
        />
      ) : (
        <DataTable<AdminFaqEntry>
          rows={entries}
          columns={entryColumns}
          getRowKey={(row) => row.id}
          loading={isLoading}
          error={queryError}
          errorTitle='帮助中心管理数据加载失败'
          errorDescription={queryError ? apiErrorMessage(queryError, '网络或服务端异常，可重试') : undefined}
          onRetry={retry}
          retrying={retrying}
          emptyTitle='暂无条目'
          toolbar={
            <div className='flex items-center gap-2'>
              <span className='text-sm text-muted-foreground'>按分类筛选</span>
              <Select
                value={categoryFilter}
                onValueChange={(value) => list.setParams({ category: value === 'all' ? null : value })}
              >
                <SelectTrigger size='sm' className='w-48'>
                  <SelectValue placeholder='全部分类' />
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    <SelectItem value='all'>全部分类</SelectItem>
                    {categories.map((category) => (
                      <SelectItem key={category.id} value={String(category.id)}>{category.title}</SelectItem>
                    ))}
                  </SelectGroup>
                </SelectContent>
              </Select>
            </div>
          }
        />
      )}

      {categoryDialog && (
        <CategoryFormDialog
          key={categoryDialog.editing?.id ?? 'new'}
          open
          onOpenChange={(open) => { if (!open) setCategoryDialog(null) }}
          category={categoryDialog.editing}
          onSubmit={submitCategory}
        />
      )}
      {entryDialog && (
        <EntryFormDialog
          key={entryDialog.editing?.id ?? 'new'}
          open
          onOpenChange={(open) => { if (!open) setEntryDialog(null) }}
          entry={entryDialog.editing}
          categories={categories}
          defaultCategoryId={categoryFilter !== 'all' ? Number(categoryFilter) : (categories[0]?.id ?? 0)}
          onSubmit={submitEntry}
        />
      )}

      <ActionConfirmDialog
        pending={confirm.pending}
        loading={confirm.loading}
        onConfirm={() => void confirm.handleConfirm()}
        onCancel={confirm.cancel}
      />
    </Page>
  )
}
