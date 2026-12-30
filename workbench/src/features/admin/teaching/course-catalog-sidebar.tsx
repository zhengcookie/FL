import { useState } from 'react'
import { Plus } from 'lucide-react'
import type { AdminTrainingCategoryDTO } from '@/api/training'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { LEGACY_CATEGORY_LABEL } from './shared'

function FacetButton({
  active,
  name,
  count,
  warn = false,
  onClick,
  className,
}: {
  active: boolean
  name: string
  count: number
  warn?: boolean
  onClick: () => void
  className?: string
}) {
  return (
    <button
      type='button'
      onClick={onClick}
      className={cn(
        'flex w-full items-center justify-between gap-2 rounded-md px-2 py-1.5 text-start text-sm transition-colors',
        active
          ? warn
            ? 'bg-destructive/10 font-medium text-destructive'
            : 'bg-primary/10 font-medium text-primary'
          : 'hover:bg-muted',
        className
      )}
    >
      <span className='truncate'>{name}</span>
      <span className='text-xs text-muted-foreground'>{count}</span>
    </button>
  )
}

export function CourseCatalogSidebar({
  categories,
  categoryParam,
  totalCourses,
  legacyCategoryCount,
  categoryCounts,
  categoriesError,
  onSelectCategory,
  onEditCategory,
  onOpenCertificates,
}: {
  categories: AdminTrainingCategoryDTO[]
  categoryParam: string
  totalCourses: number
  legacyCategoryCount: number
  categoryCounts: Map<number, number>
  categoriesError: boolean
  onSelectCategory: (value: string) => void
  onEditCategory: (category?: AdminTrainingCategoryDTO) => void
  onOpenCertificates: () => void
}) {
  const [managementValue, setManagementValue] = useState('none')
  const enabledCategories = categories.filter((category) => (category.status ?? 1) !== 0)

  return (
    <aside className='flex w-full flex-col gap-3 lg:w-56 lg:shrink-0'>
      <div className='space-y-2 rounded-lg border bg-card p-3'>
        <Select
          value={managementValue}
          onValueChange={(value) => {
            setManagementValue('none')
            if (value === 'none') return
            const category = categories.find((item) => String(item.id) === value)
            if (category) onEditCategory(category)
          }}
        >
          <SelectTrigger className='w-full'>
            <SelectValue placeholder='维护全部分类' />
          </SelectTrigger>
          <SelectContent>
            <SelectGroup>
              <SelectItem value='none'>维护全部分类</SelectItem>
              {categories.map((category) => (
                <SelectItem key={category.id} value={String(category.id)}>
                  {(category.status ?? 1) === 0 ? `${category.name}（停用）` : category.name}
                </SelectItem>
              ))}
            </SelectGroup>
          </SelectContent>
        </Select>
        <Button type='button' variant='outline' size='sm' className='w-full' onClick={() => onEditCategory()}>
          <Plus data-icon='inline-start' /> 新增分类
        </Button>
        <Button type='button' variant='ghost' size='sm' className='w-full' onClick={onOpenCertificates}>
          证书模板
        </Button>
      </div>
      <div className='rounded-lg border bg-card p-2'>
        <div className='px-2 py-1 text-xs text-muted-foreground'>课程分类</div>
        <FacetButton
          active={categoryParam === 'all'}
          name='全部课程'
          count={totalCourses}
          onClick={() => onSelectCategory('all')}
        />
        {enabledCategories.map((category) => (
          <div key={category.id} className='flex items-center gap-1'>
            <FacetButton
              active={categoryParam === String(category.id)}
              name={category.name}
              count={categoryCounts.get(category.id) ?? 0}
              onClick={() => onSelectCategory(String(category.id))}
              className='min-w-0 flex-1'
            />
            <Button
              type='button'
              variant='link'
              size='sm'
              className='h-auto px-1 text-xs'
              aria-label={`编辑分类 ${category.name}`}
              onClick={() => onEditCategory(category)}
            >
              编辑
            </Button>
          </div>
        ))}
        <FacetButton
          warn
          active={categoryParam === 'legacy'}
          name={LEGACY_CATEGORY_LABEL}
          count={legacyCategoryCount}
          onClick={() => onSelectCategory('legacy')}
        />
        {categoriesError && (
          <p className='mt-2 px-2 text-xs text-destructive'>分类加载失败，请检查网络后重试。</p>
        )}
      </div>
    </aside>
  )
}