import { Plus, Search } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'

export function CourseCatalogFilters({
  statusParam,
  filterParam,
  keywordInput,
  onKeywordChange,
  onStatusChange,
  onFilterChange,
  onCreate,
}: {
  statusParam: string
  filterParam: string
  keywordInput: string
  onKeywordChange: (value: string) => void
  onStatusChange: (value: string) => void
  onFilterChange: (value: string) => void
  onCreate: () => void
}) {
  return (
    <div className='flex flex-wrap items-center gap-2'>
      <div className='relative w-full sm:w-64'>
        <Search className='pointer-events-none absolute inset-s-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground' />
        <Input
          value={keywordInput}
          onChange={(event) => onKeywordChange(event.target.value)}
          placeholder='搜索课程名称…'
          className='ps-8'
        />
      </div>
      <Select value={statusParam} onValueChange={onStatusChange}>
        <SelectTrigger className='w-32'><SelectValue placeholder='状态' /></SelectTrigger>
        <SelectContent>
          <SelectGroup>
            <SelectItem value='all'>全部状态</SelectItem>
            <SelectItem value='1'>已发布</SelectItem>
            <SelectItem value='0'>未发布</SelectItem>
          </SelectGroup>
        </SelectContent>
      </Select>
      <Select value={filterParam} onValueChange={onFilterChange}>
        <SelectTrigger className='w-36'><SelectValue placeholder='热门/精品' /></SelectTrigger>
        <SelectContent>
          <SelectGroup>
            <SelectItem value='all'>全部</SelectItem>
            <SelectItem value='hot'>热门</SelectItem>
            <SelectItem value='featured'>精品</SelectItem>
          </SelectGroup>
        </SelectContent>
      </Select>
      <Button type='button' onClick={onCreate} className='ms-auto sm:ms-0'>
        <Plus data-icon='inline-start' /> 新增课程
      </Button>
    </div>
  )
}