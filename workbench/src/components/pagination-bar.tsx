import { ChevronLeft, ChevronRight } from 'lucide-react'
import { getPageNumbers } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'

const PAGE_SIZES = [10, 20, 50, 100]

export function PaginationBar({
  page, pageSize, total, onPageChange, onPageSizeChange,
}: {
  page: number
  pageSize: number
  total: number
  onPageChange: (page: number) => void
  onPageSizeChange?: (pageSize: number) => void
}) {
  const pageCount = Math.max(1, Math.ceil(total / pageSize))
  const current = Math.min(Math.max(1, page), pageCount)
  const pages = getPageNumbers(current, pageCount)
  const from = total === 0 ? 0 : (current - 1) * pageSize + 1
  const to = Math.min(total, current * pageSize)

  return (
    <div className='flex flex-col gap-3 text-sm text-muted-foreground sm:flex-row sm:items-center sm:justify-between'>
      <div className='flex items-center gap-3'>
        <span>共 {total} 条{total > 0 ? `，当前 ${from}–${to}` : ''}</span>
        {onPageSizeChange && (
          <div className='flex items-center gap-2'>
            <span className='hidden sm:inline'>每页</span>
            <Select value={String(pageSize)} onValueChange={(value) => onPageSizeChange(Number(value))}>
              <SelectTrigger size='sm' className='w-20' aria-label='每页条数'>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  {PAGE_SIZES.map((size) => <SelectItem key={size} value={String(size)}>{size}</SelectItem>)}
                </SelectGroup>
              </SelectContent>
            </Select>
          </div>
        )}
      </div>
      <div className='flex items-center gap-1'>
        <Button variant='outline' size='icon' className='size-8' disabled={current <= 1} onClick={() => onPageChange(current - 1)} aria-label='上一页'>
          <ChevronLeft />
        </Button>
        {pages.map((value, index) => value === '...' ? (
          <span key={`ellipsis-${index}`} className='px-1'>…</span>
        ) : (
          <Button
            key={value}
            variant={value === current ? 'default' : 'outline'}
            size='icon'
            className='size-8'
            onClick={() => onPageChange(value as number)}
            aria-label={`第 ${value} 页`}
            aria-current={value === current ? 'page' : undefined}
          >
            {value}
          </Button>
        ))}
        <Button variant='outline' size='icon' className='size-8' disabled={current >= pageCount} onClick={() => onPageChange(current + 1)} aria-label='下一页'>
          <ChevronRight />
        </Button>
      </div>
    </div>
  )
}
