import { useInfiniteQuery } from '@tanstack/react-query'
import { Loader2 } from 'lucide-react'
import { apiErrorMessage } from '@/api/client'
import { adminForumApi, type AdminForumReply, type AdminForumTopic } from '@/api/forum'
import { formatDateTime } from '@/lib/format'
import { EmptyState, PageError, TableSkeleton } from '@/components/feedback-states'
import { MarkdownContent } from '@/components/markdown-content'
import { Button } from '@/components/ui/button'
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { ImageGallery } from './image-gallery'

const REPLY_PAGE_SIZE = 20

/** 管理端帖子治理预览：正文/回复按 safe Markdown 渲染，链接仅显示文本。 */
export function ForumTopicSheet({
  topic,
  open,
  onOpenChange,
  onDeleteReply,
}: {
  topic: AdminForumTopic | null
  open: boolean
  onOpenChange: (open: boolean) => void
  onDeleteReply: (reply: AdminForumReply) => void
}) {
  const topicId = topic?.id ?? 0
  const repliesQuery = useInfiniteQuery({
    queryKey: ['admin-forum-topic-replies', topicId],
    queryFn: ({ pageParam }) => adminForumApi.getTopic(topicId, pageParam, REPLY_PAGE_SIZE),
    initialPageParam: 1,
    getNextPageParam: (lastPage) => (lastPage.page < lastPage.pages ? lastPage.page + 1 : undefined),
    enabled: open && topicId > 0,
  })

  const replies = repliesQuery.data?.pages.flatMap((page) => page.replies ?? []) ?? []
  const total = repliesQuery.data?.pages[0]?.total ?? topic?.reply_count ?? 0
  const remaining = Math.max(total - replies.length, 0)

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side='right' className='w-full gap-0 overflow-hidden sm:max-w-2xl'>
        <SheetHeader className='border-b'>
          <SheetTitle>{topic?.title ?? '帖子详情'}</SheetTitle>
          <SheetDescription>
            {topic ? `${topic.author?.username || '—'} · ${formatDateTime(topic.created_at)} · 浏览 ${topic.view_count}` : ''}
          </SheetDescription>
        </SheetHeader>
        {topic && (
          <div className='flex-1 space-y-4 overflow-y-auto p-4'>
            <div className='space-y-3 border-b pb-4'>
              <MarkdownContent content={topic.content} variant='safe' plainLinks />
              <ImageGallery images={topic.images} />
            </div>
            <div className='space-y-3'>
              <h3 className='text-sm font-medium'>回复（{total}）</h3>
              {repliesQuery.isPending ? (
                <TableSkeleton rows={3} columns={1} />
              ) : repliesQuery.isError && !repliesQuery.data ? (
                <PageError
                  title='回复加载失败'
                  description={apiErrorMessage(repliesQuery.error, '网络或服务端异常，可重试')}
                  onRetry={() => void repliesQuery.refetch()}
                  retrying={repliesQuery.isFetching}
                />
              ) : replies.length === 0 ? (
                <EmptyState title='暂无回复' />
              ) : (
                <div className='space-y-3'>
                  {replies.map((reply) => (
                    <div key={reply.id} className='border-b pb-3 last:border-b-0 last:pb-0'>
                      <div className='flex flex-wrap items-center gap-2 text-xs text-muted-foreground'>
                        <span className='grid size-6 place-items-center rounded-full bg-muted text-[11px] font-medium text-foreground'>
                          {(reply.author?.username || '?').charAt(0).toUpperCase()}
                        </span>
                        <span className='font-medium text-foreground'>{reply.author?.username || '—'}</span>
                        {reply.parent_id && reply.parent_name && (
                          <span className='rounded bg-muted px-1.5 py-0.5'>› {reply.parent_name}</span>
                        )}
                        <span>{formatDateTime(reply.created_at)}</span>
                        <Button
                          size='sm'
                          variant='ghost'
                          className='ms-auto h-7 px-2 text-destructive hover:text-destructive'
                          onClick={() => onDeleteReply(reply)}
                        >
                          删除回复
                        </Button>
                      </div>
                      <div className='mt-2'>
                        <MarkdownContent content={reply.content} variant='safe' plainLinks />
                      </div>
                      <ImageGallery images={reply.images} className='mt-2' />
                    </div>
                  ))}
                  {repliesQuery.hasNextPage && (
                    <div className='flex flex-col items-center gap-1 pt-1'>
                      {repliesQuery.isFetchNextPageError && (
                        <span className='text-xs text-destructive'>加载失败，可重试</span>
                      )}
                      <Button
                        variant='outline'
                        size='sm'
                        disabled={repliesQuery.isFetchingNextPage}
                        onClick={() => void repliesQuery.fetchNextPage()}
                      >
                        {repliesQuery.isFetchingNextPage && <Loader2 className='animate-spin' />}
                        加载更多回复（剩余 {remaining} 条）
                      </Button>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        )}
      </SheetContent>
    </Sheet>
  )
}
