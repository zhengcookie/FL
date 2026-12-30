import { useMemo, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useNavigate } from '@tanstack/react-router'
import { ArrowRight, Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import { tutorApi, type CourseDTO, type CoursePageResult } from '@/api/tutor'
import { apiErrorMessage } from '@/api/client'
import { trainingApi, type TrainingCategoryFilter } from '@/api/training'
import { credentialApi } from '@/api/credential'
import { useListState } from '@/hooks/use-list-state'
import { resolveFileUrl } from '@/utils/fileUrl'
import { cn } from '@/lib/utils'
import { Page, PageHeader } from '@/components/page'
import { EmptyState, PageError } from '@/components/feedback-states'
import { PaginationBar } from '@/components/pagination-bar'
import { StatusBadge } from '@/components/status-badge'
import { AppLink } from '@/components/app-link'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { tutorCoursesApi } from './api'
import { tutorKeys } from './query-keys'
import {
  categoryLabel,
  coursePublicEligibility,
  courseTypeName,
  levelTone,
  PublicEligibility,
} from './shared'

const DEFAULT_PAGE_SIZE = 12

function parseCategoryFilter(raw: string): TrainingCategoryFilter {
  if (!raw || raw === 'all') return 'all'
  if (raw === 'legacy') return 'legacy'
  const parsed = Number(raw)
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 'all'
}

function parseOptionalNumber(raw: string): number | null {
  if (!raw) return null
  const parsed = Number(raw)
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null
}

function FacetGroup({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <Card className='gap-2 py-4'>
      <CardContent className='flex flex-col gap-1 px-3'>
        <p className='px-2 pb-1 text-xs font-medium text-muted-foreground'>{title}</p>
        {children}
      </CardContent>
    </Card>
  )
}

function FacetItem({
  active,
  name,
  count,
  onClick,
}: {
  active: boolean
  name: string
  count: number
  onClick: () => void
}) {
  return (
    <button
      type='button'
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        'flex items-center justify-between gap-2 rounded-md px-2 py-1.5 text-left text-sm transition-colors hover:bg-muted',
        active && 'bg-muted font-medium'
      )}
    >
      <span className='truncate'>{name}</span>
      <span className='shrink-0 text-xs tabular-nums text-muted-foreground'>{count}</span>
    </button>
  )
}

function CourseCard({
  course,
  claiming,
  levelName,
  specialtyName,
  credentialName,
  onOpen,
  onClaim,
}: {
  course: CourseDTO
  claiming: boolean
  levelName: string
  specialtyName: string
  credentialName: string
  onOpen: () => void
  onClaim: () => void
}) {
  const [imgFailed, setImgFailed] = useState(false)
  const published = course.status === 1
  return (
    <Card
      className='cursor-pointer gap-0 overflow-hidden py-0 transition-colors hover:border-ring'
      onClick={onOpen}
    >
      <div className='h-[120px] w-full overflow-hidden bg-muted'>
        {course.cover_image && !imgFailed ? (
          <img
            src={resolveFileUrl(course.cover_image)}
            alt={course.name}
            className='h-full w-full object-cover'
            onError={() => setImgFailed(true)}
          />
        ) : (
          <div className='grid h-full w-full place-items-center bg-primary text-2xl font-semibold text-primary-foreground'>
            {(course.name || '课').charAt(0)}
          </div>
        )}
      </div>
      <div className='flex flex-col gap-2 p-4'>
        <div className='flex flex-wrap gap-1.5'>
          <StatusBadge label={categoryLabel(course.public_state?.category ?? course.category)} tone='info' />
          <StatusBadge label={courseTypeName(course.course_type)} tone='neutral' />
          <StatusBadge label={published ? '已发布' : '未发布'} tone={published ? 'success' : 'neutral'} />
          {levelName && <StatusBadge label={levelName} tone={levelTone(levelName)} />}
          {specialtyName && <StatusBadge label={specialtyName} tone='neutral' />}
          {credentialName && <StatusBadge label={credentialName} tone='neutral' />}
        </div>
        <PublicEligibility eligibility={coursePublicEligibility(course)} />
        <h3 className='truncate text-base font-semibold' title={course.name}>
          {course.name || '未命名课程'}
        </h3>
        <p className='line-clamp-2 min-h-[2.5rem] text-xs text-muted-foreground'>
          {course.description || '暂无简介'}
        </p>
        <div className='flex items-center justify-between gap-2 text-xs text-muted-foreground'>
          <span className='flex flex-wrap items-center gap-2'>
            <span>{course.chapter_count ?? 0} 个章节</span>
            {course.claimed_by_me ? (
              <StatusBadge label='已认领' tone='success' />
            ) : (course.claim_count ?? 0) > 0 ? (
              <span>{course.claim_count} 位讲师在编</span>
            ) : null}
          </span>
          {course.claimed_by_me ? (
            <Button asChild size='sm'>
              <AppLink
                href={`/training/tutor/course/${course.course_id}/chapters`}
                onClick={(event) => event.stopPropagation()}
              >
                管理章节 <ArrowRight />
              </AppLink>
            </Button>
          ) : (
            <Button
              size='sm'
              disabled={claiming}
              onClick={(event) => {
                event.stopPropagation()
                onClaim()
              }}
            >
              {claiming && <Loader2 className='animate-spin' />}
              认领课程
            </Button>
          )}
        </div>
      </div>
    </Card>
  )
}

export function TutorCoursesPage() {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const list = useListState({ defaultPageSize: DEFAULT_PAGE_SIZE })

  const categoryId = parseCategoryFilter(list.get('category', 'all'))
  const credentialId = parseOptionalNumber(list.get('credential_id'))
  const specialtyId = parseOptionalNumber(list.get('specialty_id'))
  const levelId = parseOptionalNumber(list.get('level_id'))

  const catalogQuery = useQuery({
    queryKey: ['tutor-courses', 'catalog-tree'],
    queryFn: () => trainingApi.getCatalogTree(),
  })
  const categoriesQuery = useQuery({
    queryKey: ['tutor-courses', 'training-categories'],
    queryFn: () => trainingApi.getCategories(),
  })
  const credentialsQuery = useQuery({
    queryKey: ['tutor-courses', 'credentials'],
    queryFn: () => credentialApi.listCredentials(),
  })

  const directions = catalogQuery.data?.specialties ?? []
  const levels = useMemo(() => {
    const map = new Map<number, { level_id: number; name: string; sort_order: number }>()
    for (const direction of directions) {
      for (const level of direction.levels ?? []) {
        if (!map.has(level.level_id)) {
          map.set(level.level_id, {
            level_id: level.level_id,
            name: level.name,
            sort_order: level.sort_order ?? 0,
          })
        }
      }
    }
    return [...map.values()].sort((a, b) => a.sort_order - b.sort_order)
  }, [directions])

  const countItems = useMemo(() => {
    const items: { specialty_id: number; level_id: number; count: number }[] = []
    for (const direction of directions) {
      for (const level of direction.levels ?? []) {
        items.push({
          specialty_id: direction.specialty_id,
          level_id: level.level_id,
          count: level.courses?.length ?? 0,
        })
      }
    }
    return items
  }, [directions])

  const scopedItems =
    specialtyId === null ? countItems : countItems.filter((item) => item.specialty_id === specialtyId)
  const totalAll = scopedItems.reduce(
    (sum, item) => sum + (levelId === null || item.level_id === levelId ? item.count : 0),
    0
  )
  const scopedTotal = scopedItems.reduce((sum, item) => sum + item.count, 0)
  const countOfDirection = (id: number) =>
    countItems.reduce(
      (sum, item) =>
        sum + (item.specialty_id === id && (levelId === null || item.level_id === levelId) ? item.count : 0),
      0
    )
  const countOfLevel = (id: number) =>
    scopedItems.reduce((sum, item) => sum + (item.level_id === id ? item.count : 0), 0)

  const levelNameOf = (id?: number | null) => {
    if (!id) return ''
    return levels.find((level) => level.level_id === id)?.name || ''
  }
  const specialtyNameOf = (id?: number | null) => {
    if (!id) return ''
    return directions.find((direction) => direction.specialty_id === id)?.name || ''
  }

  const categories = (categoriesQuery.data?.categories ?? []).filter((category) => (category.status ?? 1) !== 0)
  const credentials = credentialsQuery.data?.credentials ?? []
  const credentialNameOf = (id?: number | null, fallback?: string) => {
    if (!id) return ''
    return credentials.find((credential) => credential.id === id)?.name || fallback || ''
  }

  const params = {
    page: list.page,
    page_size: list.pageSize,
    category_id: categoryId,
    ...(credentialId !== null ? { credential_id: credentialId } : {}),
    ...(specialtyId !== null ? { specialty_id: specialtyId } : {}),
    ...(levelId !== null ? { level_id: levelId } : {}),
  }
  const coursesQuery = useQuery({
    queryKey: tutorKeys.courses(params),
    queryFn: () => tutorCoursesApi.list(params),
    placeholderData: (previous) => previous,
  })
  const courses = coursesQuery.data?.courses ?? []
  const total = coursesQuery.data?.total ?? 0

  const [claimingId, setClaimingId] = useState<number | null>(null)

  async function handleClaim(course: CourseDTO) {
    if (claimingId !== null) return
    setClaimingId(course.course_id)
    try {
      await tutorApi.claimCourse(course.course_id)
      queryClient.setQueriesData<CoursePageResult>({ queryKey: tutorKeys.coursesAll }, (previous) => {
        if (!previous) return previous
        return {
          ...previous,
          courses: previous.courses.map((item) =>
            item.course_id === course.course_id
              ? { ...item, claimed_by_me: true, claim_count: (item.claim_count ?? 0) + 1 }
              : item
          ),
        }
      })
      toast.success('已认领，可以开始编辑章节')
    } catch (error) {
      toast.error(apiErrorMessage(error, '认领课程失败'))
    } finally {
      setClaimingId(null)
      void queryClient.invalidateQueries({ queryKey: tutorKeys.coursesAll })
      void queryClient.invalidateQueries({ queryKey: tutorKeys.dashboard() })
    }
  }

  function resetFilters() {
    list.setParams({ category: null, credential_id: null, specialty_id: null, level_id: null })
  }

  const categoryValue = categoryId === 'all' ? 'all' : String(categoryId)
  const credentialValue = credentialId === null ? 'all' : String(credentialId)

  return (
    <Page>
      <PageHeader
        title='我的课程'
        description={total > 0 ? `共 ${total} 门课程` : undefined}
        actions={
          <>
            <Select
              value={categoryValue}
              onValueChange={(value) => list.setParams({ category: value === 'all' ? null : value })}
            >
              <SelectTrigger className='w-[200px]' aria-label='培训分类'>
                <SelectValue placeholder='全部培训分类' />
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  <SelectItem value='all'>全部培训分类</SelectItem>
                  {categories.map((category) => (
                    <SelectItem key={category.id} value={String(category.id)}>
                      {category.name}
                    </SelectItem>
                  ))}
                  <SelectItem value='legacy'>未分类/分类失效</SelectItem>
                </SelectGroup>
              </SelectContent>
            </Select>
            <Select
              value={credentialValue}
              onValueChange={(value) => list.setParams({ credential_id: value === 'all' ? null : value })}
            >
              <SelectTrigger className='w-[180px]' aria-label='证件'>
                <SelectValue placeholder='全部证件' />
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  <SelectItem value='all'>全部证件</SelectItem>
                  {credentials.map((credential) => (
                    <SelectItem key={credential.id} value={String(credential.id)}>
                      {credential.name}
                    </SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>
          </>
        }
      />

      <div className='flex items-start gap-5 max-[900px]:flex-col max-[900px]:items-stretch'>
        <aside className='flex w-[200px] shrink-0 flex-col gap-3 max-[900px]:w-full'>
          <FacetGroup title='专业方向'>
            <FacetItem
              active={specialtyId === null}
              name='全部课程'
              count={totalAll}
              onClick={() => list.setParams({ specialty_id: null })}
            />
            {directions.map((direction) => (
              <FacetItem
                key={direction.specialty_id}
                active={specialtyId === direction.specialty_id}
                name={direction.name}
                count={countOfDirection(direction.specialty_id)}
                onClick={() => list.setParams({ specialty_id: direction.specialty_id })}
              />
            ))}
          </FacetGroup>
          <FacetGroup title='课程等级'>
            <FacetItem
              active={levelId === null}
              name='全部等级'
              count={scopedTotal}
              onClick={() => list.setParams({ level_id: null })}
            />
            {levels.map((level) => (
              <FacetItem
                key={level.level_id}
                active={levelId === level.level_id}
                name={level.name}
                count={countOfLevel(level.level_id)}
                onClick={() => list.setParams({ level_id: level.level_id })}
              />
            ))}
          </FacetGroup>
        </aside>

        <main className='min-w-0 flex-1 space-y-4'>
          {coursesQuery.isPending ? (
            <div className='grid grid-cols-[repeat(auto-fill,minmax(260px,1fr))] gap-4'>
              {Array.from({ length: 6 }).map((_, index) => (
                <Skeleton key={index} className='h-[340px] rounded-xl' />
              ))}
            </div>
          ) : coursesQuery.isError ? (
            <PageError
              title='课程加载失败'
              description='网络或服务端异常，可重试'
              onRetry={() => void coursesQuery.refetch()}
              retrying={coursesQuery.isFetching}
            />
          ) : courses.length === 0 ? (
            <EmptyState
              title='暂无课程'
              action={
                <Button variant='outline' size='sm' onClick={resetFilters}>
                  重置筛选
                </Button>
              }
            />
          ) : (
            <>
              <div className='grid grid-cols-[repeat(auto-fill,minmax(260px,1fr))] gap-4'>
                {courses.map((course) => (
                  <CourseCard
                    key={course.course_id}
                    course={course}
                    claiming={claimingId === course.course_id}
                    levelName={levelNameOf(course.level_id) || course.level?.name || ''}
                    specialtyName={specialtyNameOf(course.specialty_id) || course.specialty?.name || ''}
                    credentialName={credentialNameOf(course.credential_id, course.credential?.name)}
                    onOpen={() =>
                      navigate({ href: `/training/tutor/course/${course.course_id}/chapters` })
                    }
                    onClaim={() => void handleClaim(course)}
                  />
                ))}
              </div>
              {total > list.pageSize && (
                <PaginationBar
                  page={list.page}
                  pageSize={list.pageSize}
                  total={total}
                  onPageChange={list.setPage}
                />
              )}
            </>
          )}
        </main>
      </div>
    </Page>
  )
}
