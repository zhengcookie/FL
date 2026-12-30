import { useEffect, useMemo, useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { adminApi, type AdminChapter, type AdminCourseItem, type CoursePayload } from '@/api/admin'
import { apiErrorMessage } from '@/api/client'
import type { CertificateTemplate, TrainingCategoryDTO } from '@/api/training'
import type { PublicState } from '@/api/generated/course'
import { Button } from '@/components/ui/button'
import { Form } from '@/components/ui/form'
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet'
import { Switch } from '@/components/ui/switch'
import { PublicEligibility } from './shared'
import { CourseChapters } from './course-chapters'
import { CourseDrawerFormFields } from './course-drawer-form'
import {
  buildPayload,
  courseSchema,
  emptyValues,
  valuesFromCourse,
  type CourseDrawerDefaults,
  type CourseFormValues,
  type CourseOption,
  type DirectionOption,
} from './course-drawer-schema'

export type { CourseDrawerDefaults, CourseOption, DirectionOption } from './course-drawer-schema'

export function CourseDrawer({
  open,
  onOpenChange,
  course,
  defaults,
  categories,
  certificateTemplates,
  directions,
  levels,
  courseOptions,
  onSearchCourses,
  onSaved,
  onVisibilityChanged,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  course: AdminCourseItem | null
  defaults: CourseDrawerDefaults
  categories: TrainingCategoryDTO[]
  certificateTemplates: CertificateTemplate[]
  directions: DirectionOption[]
  levels: DirectionOption[]
  courseOptions: CourseOption[]
  onSearchCourses: (keyword: string) => void
  onSaved: () => void
  onVisibilityChanged: (courseId: number, publicState: PublicState) => void
}) {
  const queryClient = useQueryClient()
  const courseId = course?.course_id ?? null
  const [publicState, setPublicState] = useState<PublicState | undefined>(course?.public_state)
  const [chapters, setChapters] = useState<AdminChapter[]>(course?.chapters ?? [])

  const form = useForm<CourseFormValues>({
    resolver: zodResolver(courseSchema),
    defaultValues: emptyValues(defaults),
  })

  const detailQuery = useQuery({
    queryKey: ['admin', 'course-detail', courseId],
    queryFn: () => adminApi.getCourseDetail(courseId as number),
    enabled: open && courseId != null,
    staleTime: 0,
  })

  useEffect(() => {
    if (!open) return
    setPublicState(course?.public_state)
    setChapters(course?.chapters ?? [])
    form.reset(course ? valuesFromCourse(course) : emptyValues(defaults))
  }, [open, course, defaults, form])

  useEffect(() => {
    const detail = detailQuery.data
    if (!detail || !open) return
    setChapters(detail.chapters ?? [])
    if (detail.public_state) setPublicState(detail.public_state)
    form.reset(valuesFromCourse(detail))
  }, [detailQuery.data, open, form])

  const watchedCategoryId = form.watch('category_id')
  const categoryOptions = useMemo(() => {
    const options = categories
      .filter((category) => (category.status ?? 1) !== 0)
      .map((category) => ({ value: String(category.id), label: category.name }))
    if (watchedCategoryId && !options.some((option) => option.value === watchedCategoryId)) {
      const current = categories.find((category) => String(category.id) === watchedCategoryId)
      if (current) options.push({ value: watchedCategoryId, label: `${current.name}（已停用，保留当前归属）` })
    }
    return options
  }, [categories, watchedCategoryId])
  const selectedCategoryName = categoryOptions.find((option) => option.value === watchedCategoryId)?.label

  const visibilityMutation = useMutation({
    mutationFn: ({ id, visible }: { id: number; visible: boolean }) => adminApi.setPublicVisibility(id, visible),
    onSuccess: (eligibility, variables) => {
      if (publicState) {
        const next: PublicState = { ...publicState, public_visibility: variables.visible, eligibility }
        setPublicState(next)
        onVisibilityChanged(variables.id, next)
      }
      void queryClient.invalidateQueries({ queryKey: ['admin', 'courses'] })
      toast.success(variables.visible ? '已允许公开' : '已关闭公开')
    },
    onError: (error) => toast.error(apiErrorMessage(error, '修改课程公开开关失败')),
  })

  const saveMutation = useMutation({
    mutationFn: async (variables: { id: number | null; data: CoursePayload }) => {
      if (variables.id != null) {
        await adminApi.updateCourse(variables.id, variables.data)
        return { created: false }
      }
      await adminApi.createCourse(variables.data)
      return { created: true }
    },
    onSuccess: (result) => {
      toast.success(result.created ? '已创建' : '已更新')
      onOpenChange(false)
      onSaved()
    },
    onError: (error) => toast.error(apiErrorMessage(error, '保存课程失败')),
  })

  const detailLoading = open && courseId != null && detailQuery.isPending
  const busy = saveMutation.isPending || visibilityMutation.isPending

  function submitCourse(values: CourseFormValues) {
    if (detailLoading || busy) return
    saveMutation.mutate({ id: courseId, data: buildPayload(values) })
  }

  function handleChaptersChanged() {
    void detailQuery.refetch()
    onSaved()
  }

  return (
    <Sheet open={open} onOpenChange={(next) => { if (!saveMutation.isPending) onOpenChange(next) }}>
      <SheetContent side='right' className='flex w-full flex-col gap-0 sm:max-w-[620px]'>
        <SheetHeader>
          <SheetTitle>{course ? '编辑课程' : '新增课程'}</SheetTitle>
          <SheetDescription>维护课程基础信息、公开资格与章节。</SheetDescription>
        </SheetHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(submitCourse)} className='flex min-h-0 flex-1 flex-col' noValidate>
            <div className='flex-1 space-y-4 overflow-y-auto px-4 pb-4'>
              {course && courseId != null && (
                <section className='space-y-2 rounded-lg border p-3'>
                  <h3 className='text-sm font-semibold'>公开资格</h3>
                  <PublicEligibility eligibility={publicState?.eligibility} />
                  {detailQuery.isError && (
                    <p className='flex flex-wrap items-center gap-2 text-sm'>
                      课程详情加载失败
                      <Button
                        type='button'
                        variant='link'
                        size='sm'
                        className='h-auto px-1'
                        onClick={() => void detailQuery.refetch()}
                      >
                        重试
                      </Button>
                    </p>
                  )}
                  {publicState && (
                    <div className='flex flex-wrap items-center gap-2 text-sm'>
                      <Switch
                        aria-label='允许公开课程'
                        checked={publicState.public_visibility}
                        disabled={detailLoading || busy}
                        onCheckedChange={(checked) => visibilityMutation.mutate({ id: courseId, visible: checked })}
                      />
                      <span>允许公开</span>
                      <span className='text-xs text-muted-foreground'>立即作用于已保存的课程</span>
                    </div>
                  )}
                </section>
              )}

              <CourseDrawerFormFields
                form={form}
                categoryOptions={categoryOptions}
                directions={directions}
                levels={levels}
                certificateTemplates={certificateTemplates}
                courseOptions={courseOptions}
                courseId={courseId}
                onSearchCourses={onSearchCourses}
              />

              {selectedCategoryName && (
                <p className='text-xs text-muted-foreground'>当前分类：{selectedCategoryName}</p>
              )}

              {course && courseId != null && (
                <CourseChapters
                  courseId={courseId}
                  chapters={chapters}
                  loading={detailLoading}
                  onChanged={handleChaptersChanged}
                />
              )}
            </div>
            <SheetFooter className='border-t'>
              <Button type='button' variant='outline' onClick={() => onOpenChange(false)} disabled={busy}>
                取消
              </Button>
              <Button type='submit' disabled={detailLoading || busy}>
                {busy ? '保存中…' : '保存'}
              </Button>
            </SheetFooter>
          </form>
        </Form>
      </SheetContent>
    </Sheet>
  )
}