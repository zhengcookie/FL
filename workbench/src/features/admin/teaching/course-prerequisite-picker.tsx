import { useEffect, useRef, useState } from 'react'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import type { CourseOption } from './course-drawer-schema'

export function PrerequisitePicker({
  value,
  onChange,
  options,
  excludeId,
  onSearch,
}: {
  value: number[]
  onChange: (value: number[]) => void
  options: CourseOption[]
  excludeId?: number | null
  onSearch: (keyword: string) => void
}) {
  const [keyword, setKeyword] = useState('')
  const onSearchRef = useRef(onSearch)
  useEffect(() => {
    onSearchRef.current = onSearch
  })
  useEffect(() => {
    const timer = setTimeout(() => onSearchRef.current(keyword.trim()), 300)
    return () => clearTimeout(timer)
  }, [keyword])
  return (
    <div className='grid gap-2'>
      <Input
        value={keyword}
        onChange={(event) => setKeyword(event.target.value)}
        placeholder='搜索需先完成的课程…'
      />
      <div className='max-h-40 space-y-1 overflow-y-auto rounded-md border p-2'>
        {options.length === 0 ? (
          <p className='text-xs text-muted-foreground'>暂无课程</p>
        ) : (
          options.map((option) => {
            const checked = value.includes(option.course_id)
            const disabled = option.course_id === excludeId
            return (
              <label key={option.course_id} className='flex items-center gap-2 py-1 text-sm'>
                <Checkbox
                  checked={checked}
                  disabled={disabled}
                  onCheckedChange={(next) => {
                    if (next === true) onChange([...value, option.course_id])
                    else onChange(value.filter((id) => id !== option.course_id))
                  }}
                />
                <span className={disabled ? 'text-muted-foreground' : undefined}>{option.name}</span>
              </label>
            )
          })
        )}
      </div>
      <p className='text-xs text-muted-foreground'>已选 {value.length} 门</p>
    </div>
  )
}