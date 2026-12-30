import { Fragment, useEffect, useState, type ReactNode } from 'react'
import { MoreHorizontal, Search } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'

export interface RowAction {
  key: string
  label: ReactNode
  onSelect: () => void
  destructive?: boolean
  separatorBefore?: boolean
  disabled?: boolean
}

export function RowActions({ actions, label = '操作' }: { actions: RowAction[]; label?: string }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant='ghost' size='icon' className='size-8' aria-label={label}>
          <MoreHorizontal className='size-4' />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align='end'>
        {actions.map((action) => (
          <Fragment key={action.key}>
            {action.separatorBefore && <DropdownMenuSeparator />}
            <DropdownMenuItem
              variant={action.destructive ? 'destructive' : 'default'}
              disabled={action.disabled}
              onSelect={(event) => {
                event.preventDefault()
                action.onSelect()
              }}
            >
              {action.label}
            </DropdownMenuItem>
          </Fragment>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

export function useKeywordDraft(keyword: string) {
  const [draft, setDraft] = useState(keyword)
  useEffect(() => {
    setDraft(keyword)
  }, [keyword])
  return [draft, setDraft] as const
}

export function SearchToolbar({
  value,
  onChange,
  onSearch,
  placeholder,
}: {
  value: string
  onChange: (value: string) => void
  onSearch: () => void
  placeholder: string
}) {
  return (
    <form
      className='flex items-center gap-2'
      onSubmit={(event) => {
        event.preventDefault()
        onSearch()
      }}
    >
      <div className='relative'>
        <Search className='pointer-events-none absolute inset-s-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground' />
        <Input
          value={value}
          onChange={(event) => onChange(event.target.value)}
          placeholder={placeholder}
          className='w-72 ps-8'
        />
      </div>
      <Button type='submit'>搜索</Button>
    </form>
  )
}
