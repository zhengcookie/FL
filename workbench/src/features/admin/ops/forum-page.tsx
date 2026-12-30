import { useEffect, useState, type FormEvent } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { MoreHorizontal, RefreshCw, Search, Star } from 'lucide-react'
import { toast } from 'sonner'
import { apiErrorMessage } from '@/api/client'
import {
  adminForumApi,
  forumTabQuery,
  type AdminForumReply,
  type AdminForumReportItem,
  type AdminForumTopic,
  type ForumTab,
} from '@/api/forum'
import { formatDateTime } from '@/lib/format'
import { useListState } from '@/hooks/use-list-state'
import { Page, PageHeader } from '@/components/page'
import { DataTable, type DataTableColumn } from '@/components/data-table'
import { PaginationBar } from '@/components/pagination-bar'
import { StatusBadge } from '@/components/status-badge'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { ActionConfirmDialog, useActionConfirm } from './confirm-action'
import { ForumTopicSheet } from './forum-topic-sheet'

const TOPIC_TABS: { value: ForumTab; label: string }[] = [
  { value: 'all', label: '全部帖子' },
  { value: 'discussion', label: '综合讨论区' },
  { value: 'question', label: '问答区' },
  { value: 'experience', label: '备考经验' },
]

function parseTopicTab(value: string): ForumTab {
  return value === 'discussion' || value === 'question' || value === 'experience' ? value : 'all'
}

type TopicActionKey = 'designateExperience' | 'revokeExperience' | 'featureTopic' | 'unfeatureTopic' | 'delete'

interface TopicActionDescriptor {
  title: string
  message: (row: AdminForumTopic) => string
  confirmText: string
  destructive?: boolean
  run: (row: AdminForumTopic) => Promise<unknown>
  success: string
}

const TOPIC_ACTIONS: Record<TopicActionKey, TopicActionDescriptor> = {
  designateExperience: {
    title: '认定备考经验',
    message: (row) => `认定后「${row.title}」将进入备考经验区并带上精选标识，帖主获 +30 分（每帖仅一次；已加精的帖子不重复发放）。`,
    confirmText: '认定',
    run: (row) => adminForumApi.designateExperience(row.id),
    success: '已认定为备考经验',
  },
  revokeExperience: {
    title: '取消经验认定',
    message: (row) => `确定取消「${row.title}」的备考经验认定？精选位保留，已发放积分不收回。`,
    confirmText: '取消认定',
    run: (row) => adminForumApi.revokeExperience(row.id),
    success: '已取消经验认定',
  },
  featureTopic: {
    title: '加精帖子',
    message: (row) => `加精后「${row.title}」将带上精选标识，帖主获 +30 分（每帖仅一次）。`,
    confirmText: '加精',
    run: (row) => adminForumApi.featureTopic(row.id),
    success: '已加精',
  },
  unfeatureTopic: {
    title: '取消精选',
    message: (row) => `确定取消「${row.title}」的精选标识？`,
    confirmText: '取消精选',
    run: (row) => adminForumApi.unfeatureTopic(row.id),
    success: '已取消精选',
  },
  delete: {
    title: '删除帖子',
    message: (row) => `确定删除帖子「${row.title}」？删除后不可恢复。`,
    confirmText: '删除',
    destructive: true,
    run: (row) => adminForumApi.deleteTopic(row.id),
    success: '已删除',
  },
}

export function ForumManagePage() {
  const list = useListState({ defaultPageSize: 10 })
  const reportList = useListState({ defaultPageSize: 20 })
  const queryClient = useQueryClient()
  const confirm = useActionConfirm()

  const tab = list.get('tab') === 'reports' ? 'reports' : 'topics'
  const filter = parseTopicTab(list.get('filter', 'all'))
  const keyword = list.get('q', '')
  const reportStatus = reportList.get('report_status', 'all') === '1' ? '1' : reportList.get('report_status', 'all') === '0' ? '0' : 'all'
  const [searchInput, setSearchInput] = useState(keyword)
  const [selectedTopic, setSelectedTopic] = useState<AdminForumTopic | null>(null)
  const [sheetOpen, setSheetOpen] = useState(false)

  useEffect(() => {
    setSearchInput(keyword)
  }, [keyword])

  const topicsQuery = useQuery({
    queryKey: ['admin-forum-topics', filter, keyword, list.page, list.pageSize],
    queryFn: () =>
      adminForumApi.listTopics({
        ...forumTabQuery(filter),
        page: list.page,
        page_size: list.pageSize,
        keyword: keyword || undefined,
      }),
    placeholderData: (previous) => previous,
    enabled: tab === 'topics',
  })

  const reportsQuery = useQuery({
    queryKey: ['admin-forum-reports', reportStatus, reportList.page, reportList.pageSize],
    queryFn: () =>
      adminForumApi.listReports({
        status: reportStatus === 'all' ? undefined : Number(reportStatus),
        page: reportList.page,
        page_size: reportList.pageSize,
      }),
    placeholderData: (previous) => previous,
    enabled: tab === 'reports',
  })

  const activeFetching = tab === 'topics' ? topicsQuery.isFetching : reportsQuery.isFetching

  function refresh() {
    if (tab === 'reports') void reportsQuery.refetch()
    else void topicsQuery.refetch()
  }

  function handleTabChange(value: string) {
    list.setParams({ tab: value === 'reports' ? 'reports' : null, page: null, page_size: null })
  }

  function handleFilterChange(value: string) {
    list.setParams({ filter: value === 'all' ? null : value })
  }

  function handleSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    list.setParams({ q: searchInput.trim() || null })
  }

  function handleReportStatusChange(value: string) {
    reportList.setParams({ report_status: value === 'all' ? null : value })
  }

  function openTopic(row: AdminForumTopic) {
    setSelectedTopic(row)
    setSheetOpen(true)
  }

  function onTopicAction(key: TopicActionKey, row: AdminForumTopic) {
    const descriptor = TOPIC_ACTIONS[key]
    confirm.setPending({
      title: descriptor.title,
      description: descriptor.message(row),
      confirmText: descriptor.confirmText,
      destructive: descriptor.destructive,
      action: async () => {
        await descriptor.run(row)
        toast.success(descriptor.success)
        if (key === 'delete') {
          if (selectedTopic?.id === row.id) {
            setSheetOpen(false)
            setSelectedTopic(null)
          }
          await queryClient.invalidateQueries({ queryKey: ['admin-forum-topic-replies', row.id] })
        }
        await queryClient.invalidateQueries({ queryKey: ['admin-forum-topics'] })
      },
    })
  }

  function handleDeleteReply(reply: AdminForumReply) {
    confirm.setPending({
      title: '删除回复',
      description: '确定删除这条回复？删除后不可恢复。',
      confirmText: '删除',
      destructive: true,
      action: async () => {
        await adminForumApi.deleteReply(reply.id)
        toast.success('已删除')
        await queryClient.invalidateQueries({ queryKey: ['admin-forum-topic-replies', reply.topic_id] })
        await queryClient.invalidateQueries({ queryKey: ['admin-forum-topics'] })
      },
    })
  }

  function handleReport(row: AdminForumReportItem) {
    confirm.setPending({
      title: '处理举报',
      description: '确认将该举报标记为已处理？',
      confirmText: '标记已处理',
      action: async () => {
        await adminForumApi.handleReport(row.id, 1)
        toast.success('已标记处理')
        await queryClient.invalidateQueries({ queryKey: ['admin-forum-reports'] })
      },
    })
  }

  const topicColumns: DataTableColumn<AdminForumTopic>[] = [
    {
      id: 'title',
      header: '标题',
      cell: (row) => (
        <div className='flex flex-wrap items-center gap-1.5'>
          {row.category === 'question' ? (
            <Badge variant='success'>问答</Badge>
          ) : row.chapter_id ? (
            <Badge variant='warning'>{row.chapter_title || '章节讨论'}</Badge>
          ) : (
            <Badge variant='info'>综合</Badge>
          )}
          {row.is_experience && <Badge variant='warning' className='font-semibold'>备考经验</Badge>}
          {row.is_featured && (
            <Badge variant='default' className='font-semibold'>
              <Star className='size-3' />精选
            </Badge>
          )}
          <button
            type='button'
            className='max-w-72 truncate text-left underline-offset-2 hover:underline'
            onClick={() => openTopic(row)}
          >
            {row.title}
          </button>
        </div>
      ),
    },
    { id: 'id', header: 'ID', cell: (row) => row.id, className: 'w-16 text-center' },
    { id: 'author', header: '作者', cell: (row) => row.author?.username || '—' },
    { id: 'reply_count', header: '回复数', cell: (row) => row.reply_count, className: 'w-20 text-center' },
    { id: 'view_count', header: '浏览', cell: (row) => row.view_count, className: 'w-20 text-center' },
    { id: 'created_at', header: '创建时间', cell: (row) => formatDateTime(row.created_at), className: 'w-44' },
    {
      id: 'actions',
      header: '操作',
      className: 'w-20 text-center',
      cell: (row) => (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant='ghost' size='icon' className='size-8' aria-label='操作'>
              <MoreHorizontal />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align='end'>
            <DropdownMenuItem onSelect={() => onTopicAction(row.is_experience ? 'revokeExperience' : 'designateExperience', row)}>
              {row.is_experience ? '取消经验认定' : '认定经验'}
            </DropdownMenuItem>
            {row.is_featured && row.is_experience ? (
              <DropdownMenuItem disabled>
                取消精选
                <span className='ms-auto text-[11px] text-muted-foreground'>须先取消经验认定</span>
              </DropdownMenuItem>
            ) : (
              <DropdownMenuItem onSelect={() => onTopicAction(row.is_featured ? 'unfeatureTopic' : 'featureTopic', row)}>
                {row.is_featured ? '取消精选' : '加精'}
              </DropdownMenuItem>
            )}
            <DropdownMenuSeparator />
            <DropdownMenuItem variant='destructive' onSelect={() => onTopicAction('delete', row)}>删除</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      ),
    },
  ]

  const reportColumns: DataTableColumn<AdminForumReportItem>[] = [
    { id: 'id', header: 'ID', cell: (row) => row.id, className: 'w-16 text-center' },
    { id: 'reporter', header: '举报人', cell: (row) => row.reporter || '-', className: 'w-28' },
    {
      id: 'target',
      header: '对象',
      cell: (row) => (
        <div className='flex flex-wrap items-center gap-1.5'>
          <Badge variant={row.reply_id ? 'info' : 'warning'}>{row.reply_id ? '回复' : '帖子'}</Badge>
          <span className='text-sm'>{row.topic_title || `#${row.topic_id ?? '—'}`}</span>
        </div>
      ),
    },
    {
      id: 'reason',
      header: '举报理由',
      cell: (row) => (
        <span className='block max-w-72 truncate' title={row.reason}>{row.reason}</span>
      ),
    },
    {
      id: 'status',
      header: '状态',
      className: 'w-24',
      cell: (row) => <StatusBadge label={row.status === 1 ? '已处理' : '待处理'} tone={row.status === 1 ? 'success' : 'danger'} />,
    },
    { id: 'created_at', header: '时间', cell: (row) => formatDateTime(row.created_at), className: 'w-44' },
    {
      id: 'actions',
      header: '操作',
      className: 'w-28 text-center',
      cell: (row) =>
        row.status === 0 ? (
          <Button variant='link' size='sm' onClick={() => handleReport(row)}>标记已处理</Button>
        ) : (
          <span className='text-muted-foreground'>—</span>
        ),
    },
  ]

  return (
    <Page>
      <PageHeader
        title='论坛管理'
        actions={
          <Button variant='outline' size='sm' onClick={refresh} disabled={activeFetching}>
            <RefreshCw className={activeFetching ? 'animate-spin' : ''} />刷新
          </Button>
        }
      />

      <Tabs value={tab} onValueChange={handleTabChange}>
        <TabsList>
          <TabsTrigger value='topics'>帖子管理</TabsTrigger>
          <TabsTrigger value='reports'>举报管理</TabsTrigger>
        </TabsList>
      </Tabs>

      {tab === 'topics' ? (
        <div className='space-y-4'>
          <div className='flex flex-wrap items-center gap-3'>
            <Tabs value={filter} onValueChange={handleFilterChange}>
              <TabsList>
                {TOPIC_TABS.map((option) => (
                  <TabsTrigger key={option.value} value={option.value}>{option.label}</TabsTrigger>
                ))}
              </TabsList>
            </Tabs>
            <form className='flex min-w-60 flex-1 items-center gap-2' onSubmit={handleSearch}>
              <div className='relative max-w-xs flex-1'>
                <Search className='pointer-events-none absolute inset-s-2 top-1/2 size-4 -translate-y-1/2 text-muted-foreground' />
                <Input
                  value={searchInput}
                  onChange={(event) => setSearchInput(event.target.value)}
                  placeholder='搜索标题 / 内容'
                  aria-label='搜索标题或内容'
                  className='ps-8'
                />
              </div>
              <Button type='submit' variant='secondary' size='sm'>搜索</Button>
            </form>
          </div>
          <DataTable<AdminForumTopic>
            rows={topicsQuery.data?.items ?? []}
            columns={topicColumns}
            getRowKey={(row) => row.id}
            loading={topicsQuery.isPending}
            error={topicsQuery.isError ? topicsQuery.error : undefined}
            errorTitle='帖子加载失败'
            errorDescription={topicsQuery.error ? apiErrorMessage(topicsQuery.error, '网络或服务端异常，可重试') : undefined}
            onRetry={() => void topicsQuery.refetch()}
            retrying={topicsQuery.isFetching && !topicsQuery.isPending}
            emptyTitle='暂无帖子'
          />
          <PaginationBar
            page={list.page}
            pageSize={list.pageSize}
            total={topicsQuery.data?.total ?? 0}
            onPageChange={list.setPage}
            onPageSizeChange={list.setPageSize}
          />
        </div>
      ) : (
        <div className='space-y-4'>
          <Tabs value={reportStatus} onValueChange={handleReportStatusChange}>
            <TabsList>
              <TabsTrigger value='all'>全部</TabsTrigger>
              <TabsTrigger value='0'>待处理</TabsTrigger>
              <TabsTrigger value='1'>已处理</TabsTrigger>
            </TabsList>
          </Tabs>
          <DataTable<AdminForumReportItem>
            rows={reportsQuery.data?.items ?? []}
            columns={reportColumns}
            getRowKey={(row) => row.id}
            loading={reportsQuery.isPending}
            error={reportsQuery.isError ? reportsQuery.error : undefined}
            errorTitle='举报队列加载失败'
            errorDescription={reportsQuery.error ? apiErrorMessage(reportsQuery.error, '网络或服务端异常，可重试') : undefined}
            onRetry={() => void reportsQuery.refetch()}
            retrying={reportsQuery.isFetching && !reportsQuery.isPending}
            emptyTitle='暂无举报'
          />
          <PaginationBar
            page={reportList.page}
            pageSize={reportList.pageSize}
            total={reportsQuery.data?.total ?? 0}
            onPageChange={reportList.setPage}
            onPageSizeChange={reportList.setPageSize}
          />
        </div>
      )}

      <ForumTopicSheet
        topic={selectedTopic}
        open={sheetOpen}
        onOpenChange={setSheetOpen}
        onDeleteReply={handleDeleteReply}
      />

      <ActionConfirmDialog
        pending={confirm.pending}
        loading={confirm.loading}
        onConfirm={() => void confirm.handleConfirm()}
        onCancel={confirm.cancel}
      />
    </Page>
  )
}
