import { useEffect, useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Loader2, Search } from 'lucide-react'
import { toast } from 'sonner'
import { adminApi } from '@/api/admin'
import { apiErrorMessage } from '@/api/client'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { EmptyState, PageError, TableSkeleton } from '@/components/feedback-states'
import { StatusBadge } from '@/components/status-badge'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from '@/components/ui/sheet'

/** 讲师课程分配抽屉：一次「保存」把勾选差集并发提交（新增走分配、移除走移除）。 */
export function TutorCourseAssignSheet({
  tutorId,
  tutorName,
  open,
  onOpenChange,
}: {
  tutorId: number
  tutorName: string
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const queryClient = useQueryClient()
  const [keyword, setKeyword] = useState('')
  const [selectedIds, setSelectedIds] = useState<number[]>([])
  const [confirmRemove, setConfirmRemove] = useState<{ toAdd: number[]; toRemove: number[] } | null>(null)

  const coursesQuery = useQuery({
    queryKey: ['admin', 'courses', 'assign'],
    queryFn: () => adminApi.getCourses({ page: 1, page_size: 200, filter: 'all' }),
    enabled: open,
  })
  const assignmentsQuery = useQuery({
    queryKey: ['admin', 'tutor-courses', tutorId],
    queryFn: () => adminApi.getTutorCourses(tutorId),
    enabled: open,
  })

  useEffect(() => {
    if (!assignmentsQuery.data) return
    setSelectedIds([...(assignmentsQuery.data.course_ids ?? [])])
  }, [assignmentsQuery.data])

  const courses = coursesQuery.data?.items ?? []
  const assignments = assignmentsQuery.data?.items ?? []
  const assignmentByCourse = useMemo(
    () => new Map(assignments.map((item) => [item.course_id, item])),
    [assignments]
  )
  const filteredCourses = useMemo(() => {
    const kw = keyword.trim().toLowerCase()
    if (!kw) return courses
    return courses.filter((course) => course.name.toLowerCase().includes(kw))
  }, [courses, keyword])

  const loading = coursesQuery.isPending || assignmentsQuery.isPending
  const error = coursesQuery.error ?? assignmentsQuery.error
  const retrying = coursesQuery.isFetching || assignmentsQuery.isFetching

  function toggle(courseId: number, checked: boolean) {
    setSelectedIds((current) => {
      if (checked) return current.includes(courseId) ? current : [...current, courseId]
      return current.filter((id) => id !== courseId)
    })
  }

  const saving = useMutation({
    mutationFn: async ({ toAdd, toRemove }: { toAdd: number[]; toRemove: number[] }) => {
      await Promise.all([
        toAdd.length > 0 ? adminApi.assignTutorCourses(tutorId, toAdd) : Promise.resolve(),
        toRemove.length > 0 ? adminApi.removeTutorCourses(tutorId, toRemove) : Promise.resolve(),
      ])
      return { toAdd, toRemove }
    },
    onSuccess: ({ toAdd, toRemove }) => {
      toast.success(`已更新：新增 ${toAdd.length} 门，移除 ${toRemove.length} 门`)
      void queryClient.invalidateQueries({ queryKey: ['admin', 'tutor-courses', tutorId] })
      void queryClient.invalidateQueries({ queryKey: ['admin', 'tutors'] })
      onOpenChange(false)
    },
    onError: (err) => toast.error(apiErrorMessage(err, '分配课程失败')),
    onSettled: () => setConfirmRemove(null),
  })

  function handleConfirm() {
    const before = new Set(assignments.map((item) => item.course_id))
    const after = new Set(selectedIds)
    const toAdd = [...after].filter((id) => !before.has(id))
    const toRemove = [...before].filter((id) => !after.has(id))
    if (toAdd.length === 0 && toRemove.length === 0) {
      toast.info('没有改动')
      onOpenChange(false)
      return
    }
    if (toRemove.length > 0) {
      setConfirmRemove({ toAdd, toRemove })
      return
    }
    saving.mutate({ toAdd, toRemove })
  }

  return (
    <>
      <Sheet open={open} onOpenChange={onOpenChange}>
        <SheetContent side='right' className='w-full gap-3 sm:max-w-2xl'>
          <SheetHeader>
            <SheetTitle>分配课程 · {tutorName}</SheetTitle>
            <SheetDescription>勾选即分配；取消勾选并保存将移除分配。移除后不回溯章节归属与在审内容。</SheetDescription>
          </SheetHeader>
          <div className='flex flex-wrap items-center justify-between gap-2 px-4'>
            <div className='relative'>
              <Search className='pointer-events-none absolute inset-s-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground' />
              <Input
                value={keyword}
                onChange={(event) => setKeyword(event.target.value)}
                placeholder='搜索课程名称'
                className='w-60 ps-8'
              />
            </div>
            <span className='text-sm text-muted-foreground'>
              已选 {selectedIds.length} 门 · 共 {courses.length} 门
            </span>
          </div>
          <div className='min-h-0 flex-1 overflow-y-auto px-4'>
            {error ? (
              <PageError
                title='课程加载失败'
                description={apiErrorMessage(error)}
                onRetry={() => {
                  void coursesQuery.refetch()
                  void assignmentsQuery.refetch()
                }}
                retrying={retrying}
              />
            ) : loading ? (
              <TableSkeleton rows={5} columns={1} />
            ) : filteredCourses.length === 0 ? (
              <EmptyState title='没有可分配的课程' description={keyword.trim() ? '换个关键词试试' : undefined} />
            ) : (
              <div className='flex flex-col gap-3'>
                {filteredCourses.map((course) => {
                  const assignment = assignmentByCourse.get(course.course_id)
                  return (
                    <label key={course.course_id} className='flex cursor-pointer items-center gap-2 text-sm'>
                      <Checkbox
                        checked={selectedIds.includes(course.course_id)}
                        onCheckedChange={(value) => toggle(course.course_id, value === true)}
                      />
                      <span className='font-medium'>{course.name}</span>
                      {assignment && (
                        <StatusBadge
                          label={assignment.source === 'admin' ? '管理员分配' : '他自己认领'}
                          tone={assignment.source === 'admin' ? 'success' : 'info'}
                        />
                      )}
                    </label>
                  )
                })}
              </div>
            )}
          </div>
          <SheetFooter className='flex-row justify-end'>
            <Button type='button' variant='outline' onClick={() => onOpenChange(false)}>
              取消
            </Button>
            <Button type='button' onClick={handleConfirm} disabled={loading || saving.isPending || Boolean(error)}>
              {saving.isPending && <Loader2 className='animate-spin' />}
              保存
            </Button>
          </SheetFooter>
        </SheetContent>
      </Sheet>
      <ConfirmDialog
        open={confirmRemove !== null}
        onOpenChange={(next) => {
          if (!next) setConfirmRemove(null)
        }}
        title='确认移除课程'
        desc={
          confirmRemove
            ? `将移除 ${confirmRemove.toRemove.length} 门课程。移除后该讲师不能再编辑本课程；已写章节的归属与在审内容不受影响。`
            : ''
        }
        confirmText='确认移除'
        cancelBtnText='取消'
        destructive
        isLoading={saving.isPending}
        handleConfirm={() => {
          if (confirmRemove) saving.mutate(confirmRemove)
        }}
      />
    </>
  )
}
