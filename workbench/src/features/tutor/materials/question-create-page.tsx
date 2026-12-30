import { useEffect, useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useNavigate, useRouterState } from '@tanstack/react-router'
import { ArrowLeft } from 'lucide-react'
import { toast } from 'sonner'
import { apiErrorMessage } from '@/api/client'
import { questionBankApi, type QuestionPayload } from '@/api/questionBank'
import { trainingApi } from '@/api/training'
import { Page, PageHeader } from '@/components/page'
import { SectionCard } from '@/components/section-card'
import { PageError, TableSkeleton } from '@/components/feedback-states'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Label } from '@/components/ui/label'
import { Checkbox } from '@/components/ui/checkbox'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { TagMultiSelect } from './tag-multi-select'
import { QuestionImageField } from './question-image-field'
import { QUESTION_TYPE_OPTIONS } from './helpers'

const OPTION_KEYS = ['A', 'B', 'C', 'D'] as const
const CHOICE_TYPES = ['single_choice', 'multi_choice', 'fault_image']

interface QuestionForm {
  type: string
  content: string
  options: Record<string, string> | null
  answer: string
  explanation: string
  image_url: string
  reference_answer: string
  scoring_criteria: string
  score: number
  tag_ids: number[]
  category_id: number | null
}

const EMPTY_FORM: QuestionForm = {
  type: 'single_choice',
  content: '',
  options: { A: '', B: '', C: '', D: '' },
  answer: '',
  explanation: '',
  image_url: '',
  reference_answer: '',
  scoring_criteria: '',
  score: 3,
  tag_ids: [],
  category_id: null
}

function emptyOptions(): Record<string, string> {
  return { A: '', B: '', C: '', D: '' }
}

function normalizeOptions(value: unknown): Record<string, string> | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null
  const entries = Object.entries(value as Record<string, unknown>)
  if (entries.length === 0) return null
  const result: Record<string, string> = {}
  for (const [key, item] of entries) result[key] = typeof item === 'string' ? item : String(item ?? '')
  return result
}

function extractTagIds(question: unknown): number[] {
  const record = question as { tag_ids?: unknown; tags?: unknown }
  if (Array.isArray(record.tag_ids)) return record.tag_ids.filter((id): id is number => typeof id === 'number')
  if (!Array.isArray(record.tags)) return []
  const ids: number[] = []
  for (const tag of record.tags) {
    if (!tag || typeof tag !== 'object') continue
    const id = (tag as { id?: unknown }).id
    if (typeof id === 'number') ids.push(id)
  }
  return ids
}

export function TutorQuestionCreatePage() {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const searchStr = useRouterState({ select: (state) => state.location.searchStr })
  const rawId = new URLSearchParams(searchStr).get('id')
  const parsedId = rawId ? Number(rawId) : NaN
  const isEdit = Number.isFinite(parsedId) && parsedId > 0
  const editId = isEdit ? parsedId : null

  const questionQuery = useQuery({
    queryKey: ['tutor-materials', 'question', editId],
    queryFn: () => questionBankApi.getQuestion(editId as number),
    enabled: isEdit
  })
  const tagsQuery = useQuery({
    queryKey: ['tutor-materials', 'public-tags'],
    queryFn: async () => (await trainingApi.getTags()).tags || []
  })
  const categoriesQuery = useQuery({
    queryKey: ['tutor-materials', 'categories'],
    queryFn: async () => (await trainingApi.getCategories()).categories || []
  })
  const tagOptions = useMemo(
    () => (tagsQuery.data ?? []).map((tag) => ({ id: tag.id, name: tag.name })),
    [tagsQuery.data]
  )
  const categories = useMemo(
    () => (categoriesQuery.data ?? []).filter((category) => category.status !== 0),
    [categoriesQuery.data]
  )

  const [form, setForm] = useState<QuestionForm>(EMPTY_FORM)
  const [multiAnswer, setMultiAnswer] = useState<string[]>([])
  const [initializedId, setInitializedId] = useState<number | null>(null)

  const question = questionQuery.data
  useEffect(() => {
    if (!question || initializedId === question.id) return
    const options = normalizeOptions(question.options)
    const isChoice = CHOICE_TYPES.includes(question.type)
    setForm({
      type: question.type,
      content: question.content ?? '',
      options: isChoice ? options ?? emptyOptions() : null,
      answer: question.answer ?? '',
      explanation: question.explanation ?? '',
      image_url: question.image_url ?? '',
      reference_answer: question.reference_answer ?? '',
      scoring_criteria: question.scoring_criteria ?? '',
      score: typeof question.score === 'number' ? question.score : 3,
      tag_ids: extractTagIds(question),
      category_id: question.public_state?.category?.id ?? question.category_id ?? null
    })
    setMultiAnswer(question.type === 'multi_choice' && question.answer ? question.answer.split(',') : [])
    setInitializedId(question.id)
  }, [question, initializedId])

  const saveMutation = useMutation({
    mutationFn: async (payload: QuestionPayload) => {
      if (isEdit && editId !== null) return questionBankApi.updateQuestion(editId, payload)
      return questionBankApi.createQuestion(payload)
    },
    onSuccess: () => {
      toast.success(isEdit ? '更新成功' : '创建成功')
      void queryClient.invalidateQueries({ queryKey: ['tutor-materials', 'question-manage'] })
      void queryClient.invalidateQueries({ queryKey: ['tutor-materials', 'question-tags-questions'] })
      void queryClient.invalidateQueries({ queryKey: ['tutor-materials', 'question-tags'] })
      if (editId !== null) void queryClient.invalidateQueries({ queryKey: ['tutor-materials', 'question', editId] })
      navigate({ href: '/training/tutor/question-manage' })
    },
    onError: (error) => toast.error(apiErrorMessage(error, '保存失败'))
  })

  const hasOptions = CHOICE_TYPES.includes(form.type)

  function onTypeChange(nextType: string) {
    setForm((previous) => {
      if (nextType === 'true_false' || nextType === 'short_answer') {
        return { ...previous, type: nextType, options: null, answer: '' }
      }
      return { ...previous, type: nextType, options: emptyOptions(), answer: '' }
    })
    setMultiAnswer([])
  }

  function setOption(key: string, value: string) {
    setForm((previous) => ({
      ...previous,
      options: { ...emptyOptions(), ...(previous.options ?? {}), [key]: value }
    }))
  }

  function toggleMultiAnswer(key: string, checked: boolean) {
    setMultiAnswer((previous) => checked ? [...previous, key] : previous.filter((item) => item !== key))
  }

  function submitForm() {
    if (!isEdit && !form.category_id) {
      toast.warning('请选择培训分类')
      return
    }
    const payload: QuestionPayload = {
      type: form.type,
      content: form.content,
      options: form.options ?? undefined,
      answer: form.answer,
      explanation: form.explanation,
      image_url: form.image_url,
      reference_answer: form.reference_answer,
      scoring_criteria: form.scoring_criteria,
      score: form.score,
      tag_ids: form.tag_ids,
      category_id: form.category_id
    }
    if (form.type === 'multi_choice') payload.answer = [...multiAnswer].sort().join(',')
    saveMutation.mutate(payload)
  }

  const header = (
    <PageHeader
      title={isEdit ? '编辑题目' : '新增题目'}
      actions={(
        <Button variant='outline' onClick={() => navigate({ href: '/training/tutor/question-manage' })}>
          <ArrowLeft data-icon='inline-start' /> 返回
        </Button>
      )}
    />
  )

  if (isEdit && questionQuery.isPending) {
    return (
      <Page>
        {header}
        <SectionCard contentClassName='max-w-[760px]'>
          <TableSkeleton rows={10} columns={1} />
        </SectionCard>
      </Page>
    )
  }

  if (isEdit && questionQuery.isError) {
    return (
      <Page>
        {header}
        <SectionCard contentClassName='max-w-[760px]'>
          <PageError
            title='题目加载失败'
            description='未能读取该题目内容，重试成功前不会渲染表单，避免误覆盖原题。'
            onRetry={() => void questionQuery.refetch()}
            retrying={questionQuery.isFetching}
          />
        </SectionCard>
      </Page>
    )
  }

  if (isEdit && (!question || initializedId !== question.id)) {
    return (
      <Page>
        {header}
        <SectionCard contentClassName='max-w-[760px]'>
          <TableSkeleton rows={10} columns={1} />
        </SectionCard>
      </Page>
    )
  }

  return (
    <Page>
      {header}
      <SectionCard contentClassName='max-w-[760px]'>
        <div className='flex flex-col gap-5'>
          <div className='flex flex-col gap-2'>
            <Label htmlFor='question-type'>题型 <span className='text-destructive'>*</span></Label>
            <Select value={form.type} onValueChange={onTypeChange} disabled={isEdit}>
              <SelectTrigger id='question-type' className='w-full sm:max-w-[420px]'>
                <SelectValue placeholder='选择题型' />
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  {QUESTION_TYPE_OPTIONS.map((option) => (
                    <SelectItem key={option.value} value={option.value}>{option.label}</SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>
          </div>

          <div className='flex flex-col gap-2'>
            <Label htmlFor='question-category'>
              所属分类 {!isEdit && <span className='text-destructive'>*</span>}
            </Label>
            <Select
              value={form.category_id != null ? String(form.category_id) : ''}
              onValueChange={(value) => setForm((previous) => ({ ...previous, category_id: value ? Number(value) : null }))}
            >
              <SelectTrigger id='question-category' className='w-full sm:max-w-[420px]'>
                <SelectValue placeholder='选择培训分类' />
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  {categories.map((category) => (
                    <SelectItem key={category.id} value={String(category.id)}>{category.name}</SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>
          </div>

          <div className='flex flex-col gap-2'>
            <Label>考点标签</Label>
            <TagMultiSelect
              options={tagOptions}
              value={form.tag_ids}
              onChange={(value) => setForm((previous) => ({ ...previous, tag_ids: value }))}
              placeholder='选择标签（可多选）'
              className='sm:max-w-[520px]'
            />
          </div>

          <div className='flex flex-col gap-2'>
            <Label htmlFor='question-content'>题干 <span className='text-destructive'>*</span></Label>
            <Textarea
              id='question-content'
              value={form.content}
              onChange={(event) => setForm((previous) => ({ ...previous, content: event.target.value }))}
              rows={3}
              placeholder='请输入题干'
            />
          </div>

          {form.type === 'fault_image' && (
            <QuestionImageField
              value={form.image_url}
              onChange={(url) => setForm((previous) => ({ ...previous, image_url: url }))}
            />
          )}

          {hasOptions && (
            <div className='flex flex-col gap-2'>
              <Label>选项 <span className='text-destructive'>*</span></Label>
              <div className='flex flex-col gap-2'>
                {OPTION_KEYS.map((key) => (
                  <div key={key} className='flex items-center gap-2.5'>
                    <span className='w-6 text-center font-bold'>{key}</span>
                    <Input
                      value={form.options?.[key] ?? ''}
                      onChange={(event) => setOption(key, event.target.value)}
                      placeholder={`选项${key}内容`}
                    />
                  </div>
                ))}
              </div>
            </div>
          )}

          {form.type === 'true_false' && (
            <div className='flex flex-col gap-2'>
              <Label>正确答案 <span className='text-destructive'>*</span></Label>
              <RadioGroup
                value={form.answer}
                onValueChange={(value) => setForm((previous) => ({ ...previous, answer: value }))}
                className='flex items-center gap-6'
              >
                {['对', '错'].map((value) => (
                  <label key={value} className='flex cursor-pointer items-center gap-2 text-sm'>
                    <RadioGroupItem value={value} /> {value}
                  </label>
                ))}
              </RadioGroup>
            </div>
          )}

          {(form.type === 'single_choice' || form.type === 'fault_image') && (
            <div className='flex flex-col gap-2'>
              <Label>正确答案 <span className='text-destructive'>*</span></Label>
              <RadioGroup
                value={form.answer}
                onValueChange={(value) => setForm((previous) => ({ ...previous, answer: value }))}
                className='flex items-center gap-6'
              >
                {OPTION_KEYS.map((key) => (
                  <label key={key} className='flex cursor-pointer items-center gap-2 text-sm'>
                    <RadioGroupItem value={key} /> {key}
                  </label>
                ))}
              </RadioGroup>
            </div>
          )}

          {form.type === 'multi_choice' && (
            <div className='flex flex-col gap-2'>
              <Label>正确答案 <span className='text-destructive'>*</span></Label>
              <div className='flex items-center gap-6'>
                {OPTION_KEYS.map((key) => (
                  <label key={key} className='flex cursor-pointer items-center gap-2 text-sm'>
                    <Checkbox
                      checked={multiAnswer.includes(key)}
                      onCheckedChange={(checked) => toggleMultiAnswer(key, checked === true)}
                    />
                    {key}
                  </label>
                ))}
              </div>
            </div>
          )}

          {form.type === 'short_answer' && (
            <>
              <div className='flex flex-col gap-2'>
                <Label htmlFor='question-reference'>参考答案</Label>
                <Textarea
                  id='question-reference'
                  value={form.reference_answer}
                  onChange={(event) => setForm((previous) => ({ ...previous, reference_answer: event.target.value }))}
                  rows={3}
                  placeholder='请输入参考答案'
                />
              </div>
              <div className='flex flex-col gap-2'>
                <Label htmlFor='question-scoring'>评分标准</Label>
                <Textarea
                  id='question-scoring'
                  value={form.scoring_criteria}
                  onChange={(event) => setForm((previous) => ({ ...previous, scoring_criteria: event.target.value }))}
                  rows={2}
                  placeholder='请输入评分标准'
                />
              </div>
            </>
          )}

          <div className='flex flex-col gap-2'>
            <Label htmlFor='question-score'>分值</Label>
            <Input
              id='question-score'
              type='number'
              min={1}
              max={50}
              value={form.score}
              onChange={(event) => {
                const next = event.target.value === '' ? 0 : Number(event.target.value)
                setForm((previous) => ({ ...previous, score: Number.isFinite(next) ? next : 1 }))
              }}
              onBlur={() => setForm((previous) => ({ ...previous, score: Math.min(50, Math.max(1, Math.round(previous.score) || 3)) }))}
              className='w-32'
            />
          </div>

          <div className='flex flex-col gap-2'>
            <Label htmlFor='question-explanation'>解析</Label>
            <Textarea
              id='question-explanation'
              value={form.explanation}
              onChange={(event) => setForm((previous) => ({ ...previous, explanation: event.target.value }))}
              rows={2}
              placeholder='请输入解析'
            />
          </div>

          <div className='flex flex-wrap items-center gap-3 pt-1'>
            <Button onClick={submitForm} disabled={saveMutation.isPending}>
              {saveMutation.isPending ? '提交中…' : isEdit ? '更新' : '创建'}
            </Button>
            <Button variant='outline' disabled={saveMutation.isPending} onClick={() => navigate({ href: '/training/tutor/question-manage' })}>
              取消
            </Button>
          </div>
        </div>
      </SectionCard>
    </Page>
  )
}
