import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'
import { EmptyState, PageError, TableSkeleton } from '@/components/feedback-states'
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table'

export interface DataTableColumn<T> {
  id: string
  header: ReactNode
  cell: (row: T) => ReactNode
  className?: string
  headerClassName?: string
}

export interface DataTableProps<T> {
  rows: T[]
  columns: DataTableColumn<T>[]
  getRowKey: (row: T) => string | number
  loading?: boolean
  error?: unknown
  errorTitle?: string
  errorDescription?: string
  onRetry?: () => void
  retrying?: boolean
  emptyTitle?: string
  emptyDescription?: string
  emptyAction?: ReactNode
  toolbar?: ReactNode
  footer?: ReactNode
  className?: string
}

export function DataTable<T>({
  rows, columns, getRowKey, loading = false, error, errorTitle = '列表加载失败',
  errorDescription = '请稍后重试。', onRetry, retrying = false, emptyTitle = '暂无数据',
  emptyDescription, emptyAction, toolbar, footer, className,
}: DataTableProps<T>) {
  return (
    <div className={cn('flex flex-col gap-3', className)}>
      {toolbar && <div className='flex flex-wrap items-center gap-2'>{toolbar}</div>}
      {error ? (
        <PageError title={errorTitle} description={errorDescription} onRetry={onRetry} retrying={retrying} />
      ) : loading && rows.length === 0 ? (
        <div className='rounded-lg border'><TableSkeleton columns={Math.max(columns.length, 2)} /></div>
      ) : rows.length === 0 ? (
        <EmptyState title={emptyTitle} description={emptyDescription} action={emptyAction} />
      ) : (
        <div className='overflow-hidden rounded-lg border'>
          <Table>
            <TableHeader>
              <TableRow>
                {columns.map((column) => (
                  <TableHead key={column.id} className={column.headerClassName}>{column.header}</TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((row) => (
                <TableRow key={getRowKey(row)}>
                  {columns.map((column) => (
                    <TableCell key={column.id} className={column.className}>{column.cell(row)}</TableCell>
                  ))}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
      {footer}
    </div>
  )
}
