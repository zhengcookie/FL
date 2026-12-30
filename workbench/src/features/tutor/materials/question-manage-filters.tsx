import { RotateCcw, Search } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { QUESTION_STATUS_OPTIONS, QUESTION_TYPE_OPTIONS } from './helpers'

interface SelectOption { label: string; value: string }

export function QuestionManageFilters({
  categoryValue,
  categoryOptions,
  onCategoryChange,
  credentialValue,
  credentials,
  onCredentialChange,
  typeFilter,
  onTypeChange,
  statusFilter,
  onStatusChange,
  keywordDraft,
  onKeywordChange,
  onKeywordSubmit,
  hasFilters,
  onReset,
  mineOnly,
  onMineChange
}: {
  categoryValue: string
  categoryOptions: SelectOption[]
  onCategoryChange: (value: string) => void
  credentialValue: string
  credentials: { id: number; name: string }[]
  onCredentialChange: (value: string) => void
  typeFilter: string
  onTypeChange: (value: string) => void
  statusFilter: string
  onStatusChange: (value: string) => void
  keywordDraft: string
  onKeywordChange: (value: string) => void
  onKeywordSubmit: () => void
  hasFilters: boolean
  onReset: () => void
  mineOnly: boolean
  onMineChange: (checked: boolean) => void
}) {
  return (
    <div className='flex flex-wrap items-center gap-2'>
      <Select value={categoryValue} onValueChange={onCategoryChange}>
        <SelectTrigger className='w-[200px]' aria-label='培训分类'>
          <SelectValue placeholder='全部培训分类' />
        </SelectTrigger>
        <SelectContent>
          <SelectGroup>
            {categoryOptions.map((option) => (
              <SelectItem key={option.value} value={option.value}>{option.label}</SelectItem>
            ))}
          </SelectGroup>
        </SelectContent>
      </Select>
      <Select value={credentialValue} onValueChange={onCredentialChange}>
        <SelectTrigger className='w-[180px]' aria-label='所属证件'>
          <SelectValue placeholder='所属证件' />
        </SelectTrigger>
        <SelectContent>
          <SelectGroup>
            <SelectItem value='all'>全部证件</SelectItem>
            {credentials.map((credential) => (
              <SelectItem key={credential.id} value={String(credential.id)}>{credential.name}</SelectItem>
            ))}
          </SelectGroup>
        </SelectContent>
      </Select>
      <Select value={typeFilter || 'all'} onValueChange={onTypeChange}>
        <SelectTrigger className='w-[130px]' aria-label='题型'>
          <SelectValue placeholder='题型' />
        </SelectTrigger>
        <SelectContent>
          <SelectGroup>
            <SelectItem value='all'>全部题型</SelectItem>
            {QUESTION_TYPE_OPTIONS.map((option) => (
              <SelectItem key={option.value} value={option.value}>{option.label}</SelectItem>
            ))}
          </SelectGroup>
        </SelectContent>
      </Select>
      <Select value={statusFilter || 'all'} onValueChange={onStatusChange}>
        <SelectTrigger className='w-[120px]' aria-label='状态'>
          <SelectValue placeholder='状态' />
        </SelectTrigger>
        <SelectContent>
          <SelectGroup>
            <SelectItem value='all'>全部状态</SelectItem>
            {QUESTION_STATUS_OPTIONS.map((option) => (
              <SelectItem key={option.value} value={option.value}>{option.label}</SelectItem>
            ))}
          </SelectGroup>
        </SelectContent>
      </Select>
      <Input
        value={keywordDraft}
        onChange={(event) => onKeywordChange(event.target.value)}
        onKeyDown={(event) => { if (event.key === 'Enter') onKeywordSubmit() }}
        placeholder='搜索题目'
        className='w-[200px]'
        aria-label='搜索题目'
      />
      <Button onClick={onKeywordSubmit}><Search data-icon='inline-start' /> 查询</Button>
      {hasFilters && (
        <Button variant='ghost' onClick={onReset}>
          <RotateCcw data-icon='inline-start' /> 重置
        </Button>
      )}
      <div className='ml-auto flex items-center gap-2 text-sm text-muted-foreground'>
        <Switch id='tutor-question-mine-only' checked={mineOnly} onCheckedChange={onMineChange} />
        <Label htmlFor='tutor-question-mine-only'>只看我创建的</Label>
      </div>
    </div>
  )
}