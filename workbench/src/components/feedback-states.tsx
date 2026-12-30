import { RefreshCw, TriangleAlert } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@/components/ui/empty'
import { Skeleton } from '@/components/ui/skeleton'
import { Spinner } from '@/components/ui/spinner'

export function FullPageLoader({ label = '正在加载…' }: { label?: string }) {
  return (
    <div className='flex min-h-svh items-center justify-center gap-2 text-sm text-muted-foreground' role='status'>
      <Spinner aria-hidden='true' /> {label}
    </div>
  )
}

export function FullPageError({
  title = '加载失败',
  description,
  onRetry,
  retrying = false,
}: {
  title?: string
  description?: string
  onRetry?: () => void
  retrying?: boolean
}) {
  return (
    <Empty className='min-h-svh'>
      <EmptyHeader>
        <EmptyMedia variant='icon'>
          <TriangleAlert />
        </EmptyMedia>
        <EmptyTitle>{title}</EmptyTitle>
        {description && <EmptyDescription>{description}</EmptyDescription>}
      </EmptyHeader>
      {onRetry && (
        <EmptyContent>
          <Button onClick={onRetry} disabled={retrying}>
            {retrying ? <Spinner /> : <RefreshCw data-icon='inline-start' />}
            重试
          </Button>
        </EmptyContent>
      )}
    </Empty>
  )
}

export function PageError({
  title = '加载失败',
  description = '请稍后重试。',
  onRetry,
  retrying = false,
  className,
}: {
  title?: string
  description?: string
  onRetry?: () => void
  retrying?: boolean
  className?: string
}) {
  return (
    <Empty role='alert' className={cn('w-full', className)}>
      <EmptyHeader>
        <EmptyMedia variant='icon'>
          <TriangleAlert />
        </EmptyMedia>
        <EmptyTitle>{title}</EmptyTitle>
        {description && <EmptyDescription>{description}</EmptyDescription>}
      </EmptyHeader>
      {onRetry && (
        <EmptyContent>
          <Button variant='outline' size='sm' onClick={onRetry} disabled={retrying}>
            {retrying ? <Spinner /> : <RefreshCw data-icon='inline-start' />}
            重试
          </Button>
        </EmptyContent>
      )}
    </Empty>
  )
}

export function EmptyState({
  title = '暂无数据',
  description,
  action,
}: {
  title?: string
  description?: string
  action?: React.ReactNode
}) {
  return (
    <Empty className='w-full'>
      <EmptyHeader>
        <EmptyTitle>{title}</EmptyTitle>
        {description && <EmptyDescription>{description}</EmptyDescription>}
      </EmptyHeader>
      {action && <EmptyContent>{action}</EmptyContent>}
    </Empty>
  )
}

export function TableSkeleton({ rows = 5, columns = 4 }: { rows?: number; columns?: number }) {
  return (
    <div className='flex flex-col gap-3 p-4'>
      {Array.from({ length: rows }).map((_, rowIndex) => (
        <div
          key={rowIndex}
          className='grid gap-3'
          style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}
        >
          {Array.from({ length: columns }).map((__, columnIndex) => (
            <Skeleton key={columnIndex} className='h-5 w-full' />
          ))}
        </div>
      ))}
    </div>
  )
}
