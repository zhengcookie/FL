import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { adminApi, type AdminCourseItem } from '@/api/admin'
import { trainingApi, type CatalogLevelNode, type CatalogSpecialtyNode } from '@/api/training'
import { apiErrorMessage } from '@/api/client'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { EmptyState, PageError, TableSkeleton } from '@/components/feedback-states'
import { SectionCard } from '@/components/section-card'
import { StatusBadge } from '@/components/status-badge'
import { Button } from '@/components/ui/button'
import { NameFormDialog } from './name-form-dialog'

type DeleteTarget =
  | { kind: 'direction'; id: number; name: string }
  | { kind: 'level'; id: number; name: string }
  | { kind: 'course'; id: number; name: string }

const DELETE_COPY: Record<DeleteTarget['kind'], { title: string; desc: string }> = {
  direction: { title: '删除专业方向', desc: '删除该方向后，其下课程将变为未关联方向（等级保留），确定？' },
  level: { title: '删除课程等级', desc: '删除该等级后，其下课程将变为未关联等级，确定？' },
  course: { title: '删除课程', desc: '删除该课程会级联删除其章节，确定？' },
}

export function CatalogTree({
  onEditCourse,
  onCreateCourse,
}: {
  onEditCourse: (course: AdminCourseItem) => void
  onCreateCourse: (specialtyId: number, levelId: number) => void
}) {
  const queryClient = useQueryClient()
  const [directionDialog, setDirectionDialog] = useState<{ open: boolean; editing: CatalogSpecialtyNode | null }>({
    open: false,
    editing: null,
  })
  const [levelDialog, setLevelDialog] = useState<{ open: boolean; editing: CatalogLevelNode | null }>({
    open: false,
    editing: null,
  })
  const [deleteTarget, setDeleteTarget] = useState<DeleteTarget | null>(null)

  const treeQuery = useQuery({
    queryKey: ['admin', 'catalog-tree'],
    queryFn: () => trainingApi.getAdminCatalogTree(),
  })

  function invalidateCatalog() {
    void queryClient.invalidateQueries({ queryKey: ['admin', 'catalog-tree'] })
    void queryClient.invalidateQueries({ queryKey: ['admin', 'courses'] })
    void queryClient.invalidateQueries({ queryKey: ['admin', 'course-options'] })
  }

  const directionMutation = useMutation({
    mutationFn: async (variables: { id: number | null; name: string }) => {
      if (variables.id != null) await trainingApi.updateDirection(variables.id, { name: variables.name })
      else await trainingApi.createDirection({ name: variables.name })
    },
    onSuccess: (_, variables) => {
      toast.success(variables.id != null ? '已更新' : '已创建')
      setDirectionDialog({ open: false, editing: null })
      invalidateCatalog()
    },
    onError: (error) => toast.error(apiErrorMessage(error, '保存方向失败')),
  })

  const levelMutation = useMutation({
    mutationFn: async (variables: { id: number | null; name: string }) => {
      if (variables.id != null) await trainingApi.updateLevel(variables.id, { name: variables.name })
      else await trainingApi.createLevel({ name: variables.name })
    },
    onSuccess: (_, variables) => {
      toast.success(variables.id != null ? '已更新' : '已创建')
      setLevelDialog({ open: false, editing: null })
      invalidateCatalog()
    },
    onError: (error) => toast.error(apiErrorMessage(error, '保存等级失败')),
  })

  const swapMutation = useMutation({
    mutationFn: (variables: { kind: 'direction' | 'level'; id: number; swapWith: number }) =>
      variables.kind === 'direction'
        ? trainingApi.swapDirection(variables.id, variables.swapWith)
        : trainingApi.swapLevel(variables.id, variables.swapWith),
    onSuccess: () => {
      toast.success('排序已更新')
      invalidateCatalog()
    },
    onError: (error) => toast.error(apiErrorMessage(error, '排序失败')),
  })

  const moveCourseMutation = useMutation({
    mutationFn: async (variables: { courseId: number; delta: -1 | 1 }) => {
      const neighbors = await adminApi.getCourseSortNeighbors(variables.courseId)
      const targetId = variables.delta === -1 ? neighbors.previous_id : neighbors.next_id
      if (targetId == null) return false
      await adminApi.swapCourse(variables.courseId, targetId)
      return true
    },
    onSuccess: (moved) => {
      if (!moved) return
      toast.success('排序已更新')
      invalidateCatalog()
    },
    onError: (error) => toast.error(apiErrorMessage(error, '排序失败')),
  })

  const deleteMutation = useMutation({
    mutationFn: async (target: DeleteTarget) => {
      if (target.kind === 'direction') await trainingApi.deleteDirection(target.id)
      else if (target.kind === 'level') await trainingApi.deleteLevel(target.id)
      else await adminApi.deleteCourse(target.id)
    },
    onSuccess: () => {
      toast.success('已删除')
      setDeleteTarget(null)
      invalidateCatalog()
    },
    onError: (error) => toast.error(apiErrorMessage(error, '删除失败')),
  })

  const busy = swapMutation.isPending || moveCourseMutation.isPending

  const specialties = treeQuery.data?.specialties ?? []

  return (
    <>
      <SectionCard
        title='课程目录树'
        actions={
          <Button
            type='button'
            size='sm'
            onClick={() => setDirectionDialog({ open: true, editing: null })}
          >
            新增专业方向
          </Button>
        }
      >
        {treeQuery.isPending ? (
          <TableSkeleton rows={6} columns={2} />
        ) : treeQuery.isError ? (
          <PageError
            title='目录树加载失败'
            description={apiErrorMessage(treeQuery.error, '网络或服务端异常，可重试')}
            onRetry={() => void treeQuery.refetch()}
            retrying={treeQuery.isFetching}
          />
        ) : specialties.length === 0 ? (
          <EmptyState title='暂无目录数据' />
        ) : (
          <div className='space-y-3'>
            {specialties.map((specialty, specialtyIndex) => (
              <div key={specialty.specialty_id} className='rounded-md border p-3'>
                <div className='flex flex-wrap items-center gap-2'>
                  <span className='font-medium'>{specialty.name}</span>
                  {specialty.code && <span className='text-xs text-muted-foreground'>{specialty.code}</span>}
                  {specialty.status === 0 && <StatusBadge label='停用' tone='neutral' />}
                  <div className='ms-auto flex flex-wrap items-center gap-1'>
                    <Button
                      type='button'
                      variant='link'
                      size='sm'
                      className='h-auto px-1'
                      onClick={() => setLevelDialog({ open: true, editing: null })}
                    >
                      新增等级
                    </Button>
                    <Button
                      type='button'
                      variant='link'
                      size='sm'
                      className='h-auto px-1'
                      disabled={specialtyIndex === 0 || busy}
                      onClick={() =>
                        swapMutation.mutate({
                          kind: 'direction',
                          id: specialty.specialty_id,
                          swapWith: specialties[specialtyIndex - 1].specialty_id,
                        })
                      }
                    >
                      上移
                    </Button>
                    <Button
                      type='button'
                      variant='link'
                      size='sm'
                      className='h-auto px-1'
                      disabled={specialtyIndex === specialties.length - 1 || busy}
                      onClick={() =>
                        swapMutation.mutate({
                          kind: 'direction',
                          id: specialty.specialty_id,
                          swapWith: specialties[specialtyIndex + 1].specialty_id,
                        })
                      }
                    >
                      下移
                    </Button>
                    <Button
                      type='button'
                      variant='link'
                      size='sm'
                      className='h-auto px-1'
                      onClick={() => setDirectionDialog({ open: true, editing: specialty })}
                    >
                      编辑
                    </Button>
                    <Button
                      type='button'
                      variant='link'
                      size='sm'
                      className='h-auto px-1 text-destructive'
                      onClick={() =>
                        setDeleteTarget({ kind: 'direction', id: specialty.specialty_id, name: specialty.name })
                      }
                    >
                      删除
                    </Button>
                  </div>
                </div>

                <div className='mt-2 space-y-2 border-s-2 ps-3'>
                  {(specialty.levels ?? []).map((level, levelIndex, levelList) => {
                    const courses = level.courses ?? []
                    return (
                      <div key={`${specialty.specialty_id}-${level.level_id}`} className='space-y-1'>
                        <div className='flex flex-wrap items-center gap-2'>
                          <span className='text-sm font-medium'>{level.name}</span>
                          {level.code && <span className='text-xs text-muted-foreground'>{level.code}</span>}
                          {level.status === 0 && <StatusBadge label='停用' tone='neutral' />}
                          <div className='ms-auto flex flex-wrap items-center gap-1'>
                            <Button
                              type='button'
                              variant='link'
                              size='sm'
                              className='h-auto px-1'
                              onClick={() => onCreateCourse(specialty.specialty_id, level.level_id)}
                            >
                              新增课程
                            </Button>
                            <Button
                              type='button'
                              variant='link'
                              size='sm'
                              className='h-auto px-1'
                              disabled={levelIndex === 0 || busy}
                              onClick={() =>
                                swapMutation.mutate({
                                  kind: 'level',
                                  id: level.level_id,
                                  swapWith: levelList[levelIndex - 1].level_id,
                                })
                              }
                            >
                              上移
                            </Button>
                            <Button
                              type='button'
                              variant='link'
                              size='sm'
                              className='h-auto px-1'
                              disabled={levelIndex === levelList.length - 1 || busy}
                              onClick={() =>
                                swapMutation.mutate({
                                  kind: 'level',
                                  id: level.level_id,
                                  swapWith: levelList[levelIndex + 1].level_id,
                                })
                              }
                            >
                              下移
                            </Button>
                            <Button
                              type='button'
                              variant='link'
                              size='sm'
                              className='h-auto px-1'
                              onClick={() => setLevelDialog({ open: true, editing: level })}
                            >
                              编辑
                            </Button>
                            <Button
                              type='button'
                              variant='link'
                              size='sm'
                              className='h-auto px-1 text-destructive'
                              onClick={() => setDeleteTarget({ kind: 'level', id: level.level_id, name: level.name })}
                            >
                              删除
                            </Button>
                          </div>
                        </div>

                        <div className='ms-2 space-y-1 border-s ps-3'>
                          {courses.length === 0 ? (
                            <p className='text-xs text-muted-foreground'>暂无课程</p>
                          ) : (
                            courses.map((course, courseIndex) => (
                              <div key={course.course_id} className='flex flex-wrap items-center gap-2 py-1 text-sm'>
                                <span>{course.name}</span>
                                <StatusBadge
                                  label={course.status === 1 ? '上架' : '下架'}
                                  tone={course.status === 1 ? 'success' : 'info'}
                                />
                                {course.is_hot && <StatusBadge label='热门' tone='warning' />}
                                {course.is_featured && <StatusBadge label='精品' tone='info' />}
                                <span className='text-xs text-muted-foreground'>
                                  {course.chapter_count ?? course.chapters?.length ?? 0} 章节
                                </span>
                                <div className='ms-auto flex flex-wrap items-center gap-1'>
                                  <Button
                                    type='button'
                                    variant='link'
                                    size='sm'
                                    className='h-auto px-1'
                                    onClick={() => onEditCourse(course as AdminCourseItem)}
                                  >
                                    编辑
                                  </Button>
                                  <Button
                                    type='button'
                                    variant='link'
                                    size='sm'
                                    className='h-auto px-1'
                                    disabled={courseIndex === 0 || busy}
                                    onClick={() => moveCourseMutation.mutate({ courseId: course.course_id, delta: -1 })}
                                  >
                                    上移
                                  </Button>
                                  <Button
                                    type='button'
                                    variant='link'
                                    size='sm'
                                    className='h-auto px-1'
                                    disabled={courseIndex === courses.length - 1 || busy}
                                    onClick={() => moveCourseMutation.mutate({ courseId: course.course_id, delta: 1 })}
                                  >
                                    下移
                                  </Button>
                                  <Button
                                    type='button'
                                    variant='link'
                                    size='sm'
                                    className='h-auto px-1 text-destructive'
                                    onClick={() =>
                                      setDeleteTarget({ kind: 'course', id: course.course_id, name: course.name })
                                    }
                                  >
                                    删除
                                  </Button>
                                </div>
                              </div>
                            ))
                          )}
                        </div>
                      </div>
                    )
                  })}
                </div>
              </div>
            ))}
          </div>
        )}
      </SectionCard>

      <NameFormDialog
        open={directionDialog.open}
        onOpenChange={(next) => { if (!next) setDirectionDialog({ open: false, editing: null }); else setDirectionDialog((prev) => ({ ...prev, open: next })) }}
        title={directionDialog.editing ? '编辑专业方向' : '新增专业方向'}
        placeholder='如：操作、维修、安全、电池'
        initialName={directionDialog.editing?.name ?? ''}
        submitting={directionMutation.isPending}
        onSubmit={(name) => directionMutation.mutate({ id: directionDialog.editing?.specialty_id ?? null, name })}
      />

      <NameFormDialog
        open={levelDialog.open}
        onOpenChange={(next) => { if (!next) setLevelDialog({ open: false, editing: null }); else setLevelDialog((prev) => ({ ...prev, open: next })) }}
        title={levelDialog.editing ? '编辑课程等级' : '新增课程等级'}
        placeholder='如：入门、进阶、专项、认证'
        initialName={levelDialog.editing?.name ?? ''}
        submitting={levelMutation.isPending}
        onSubmit={(name) => levelMutation.mutate({ id: levelDialog.editing?.level_id ?? null, name })}
      />

      <ConfirmDialog
        open={deleteTarget !== null}
        onOpenChange={(next) => { if (!next && !deleteMutation.isPending) setDeleteTarget(null) }}
        title={deleteTarget ? DELETE_COPY[deleteTarget.kind].title : '删除'}
        desc={deleteTarget ? DELETE_COPY[deleteTarget.kind].desc : ''}
        confirmText='删除'
        destructive
        isLoading={deleteMutation.isPending}
        handleConfirm={() => { if (deleteTarget) deleteMutation.mutate(deleteTarget) }}
      />
    </>
  )
}
