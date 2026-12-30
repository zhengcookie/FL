import { useMemo, useState } from 'react'
import { ChevronDown } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'

export interface TagOption {
  id: number
  name: string
}

export function TagMultiSelect({
  options,
  value,
  onChange,
  placeholder = '选择标签（可多选）',
  disabled = false,
  className
}: {
  options: TagOption[]
  value: number[]
  onChange: (value: number[]) => void
  placeholder?: string
  disabled?: boolean
  className?: string
}) {
  const [open, setOpen] = useState(false)
  const [keyword, setKeyword] = useState('')
  const selected = useMemo(() => options.filter((option) => value.includes(option.id)), [options, value])
  const filtered = useMemo(() => {
    const text = keyword.trim().toLowerCase()
    if (!text) return options
    return options.filter((option) => option.name.toLowerCase().includes(text))
  }, [options, keyword])
  const label = selected.length === 0
    ? placeholder
    : selected.length === 1
      ? selected[0].name
      : `已选 ${selected.length} 个：${selected[0].name} 等`

  function toggle(id: number, checked: boolean) {
    onChange(checked ? [...value, id] : value.filter((item) => item !== id))
  }

  return (
    <Popover open={open} onOpenChange={(next) => { setOpen(next); if (!next) setKeyword('') }}>
      <PopoverTrigger asChild>
        <Button
          type='button'
          variant='outline'
          disabled={disabled}
          className={cn('w-full justify-between font-normal', className)}
        >
          <span className={cn('truncate', selected.length === 0 && 'text-muted-foreground')}>{label}</span>
          <ChevronDown className='size-4 opacity-50' />
        </Button>
      </PopoverTrigger>
      <PopoverContent className='w-72 p-2' align='start'>
        <Input
          value={keyword}
          onChange={(event) => setKeyword(event.target.value)}
          placeholder='搜索标签'
          className='mb-2 h-8'
        />
        <div className='max-h-56 overflow-y-auto'>
          {filtered.length === 0 ? (
            <p className='px-2 py-3 text-sm text-muted-foreground'>暂无匹配标签</p>
          ) : filtered.map((option) => (
            <label key={option.id} className='flex cursor-pointer items-center gap-2 rounded-sm px-2 py-1.5 text-sm hover:bg-accent'>
              <Checkbox
                checked={value.includes(option.id)}
                onCheckedChange={(checked) => toggle(option.id, checked === true)}
              />
              <span>{option.name}</span>
            </label>
          ))}
        </div>
      </PopoverContent>
    </Popover>
  )
}