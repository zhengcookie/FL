import { useEffect, useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import type { RecruitResumeItem } from '@/api/recruit'
import { useListState } from '@/hooks/use-list-state'
import { Page, PageHeader } from '@/components/page'
import { PaginationBar } from '@/components/pagination-bar'
import { EmptyState, PageError } from '@/components/feedback-states'
import { AppLink } from '@/components/app-link'
import { StatusBadge } from '@/components/status-badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { formatDate } from '@/lib/format'
import { contactBadge, companyAvailability } from '@/utils/contactRequestStatus'
import { listRecruitResumes, recruitKeys, type RecruitResumeQueryParams } from './api'
import { RECRUIT_PATHS } from './paths'
import {
  REGION_PROVINCES, citiesOfRegion, isMunicipalityRegion, joinRegionPath, splitRegionPath,
} from './region-data'
import { useRecruitCredentialOptions, useRecruitPositionOptions } from './use-recruit-meta'

const ALL_VALUE = '__all__'
const EXPERIENCE_OPTIONS = [1, 3, 5, 10]
const JOB_NATURE_OPTIONS = [
  { label: '全职', value: 'fulltime' },
  { label: '兼职', value: 'parttime' },
  { label: '合同', value: 'contract' },
]
const AVAILABLE_IN_OPTIONS = [
  { label: '随时', value: 'immediate' },
  { label: '1周内', value: '1w' },
  { label: '2周内', value: '2w' },
  { label: '1月内', value: '1m' },
]

function parseNumberParam(raw: string): number | undefined {
  const trimmed = raw.trim()
  if (trimmed === '') return undefined
  const value = Number(trimmed)
  return Number.isFinite(value) ? value : undefined
}

function ResumeCard({ item }: { item: RecruitResumeItem }) {
  const badge = contactBadge(item.contact_state)
  const avail = companyAvailability(item.company_disabled)
  return (
    <div className='flex min-h-40 flex-col rounded-xl border bg-card p-4 transition-colors hover:border-primary/40'>
      <div className='flex items-center justify-between gap-2'>
        <div className='min-w-0 flex-1 truncate text-sm font-semibold'>
          {item.real_name || item.real_name_masked || '匿名学员'}
        </div>
        {badge && <StatusBadge label={badge.label} tone={badge.tone} />}
      </div>
      <div className='mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground'>
        {avail && (
          <span className='min-w-0 max-w-full [&>span]:whitespace-normal [&>span]:text-start'>
            <StatusBadge label={avail.label} tone={avail.tone} />
          </span>
        )}
        {item.expected_position_extra && <span>{item.expected_position_extra}</span>}
        {item.expected_regions && item.expected_regions.length > 0 && (
          <span>意向：{item.expected_regions.join('、')}</span>
        )}
        {item.salary_negotiable ? (
          <span>薪资面议</span>
        ) : item.salary_min != null || item.salary_max != null ? (
          <span>
            薪资：{item.salary_min ?? '-'}-{item.salary_max ?? '-'}
          </span>
        ) : null}
        <span>{item.experience_years}年经验</span>
      </div>
      <div className='mt-auto flex items-end justify-between gap-2 pt-3'>
        <div className='text-xs text-muted-foreground'>更新于 {formatDate(item.updated_at)}</div>
        <AppLink
          href={RECRUIT_PATHS.resumeDetail(item.user_id)}
          className='shrink-0 text-xs font-medium text-primary hover:underline'
        >
          查看详情
        </AppLink>
      </div>
    </div>
  )
}

function ResumeGridSkeleton() {
  return (
    <div className='grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4'>
      {Array.from({ length: 8 }).map((_, index) => (
        <Skeleton key={index} className='h-40 rounded-xl' />
      ))}
    </div>
  )
}

export function RecruitResumesPage() {
  const { page, pageSize, get, setParams, setPage, setPageSize } = useListState({ defaultPageSize: 20 })
  const clampedPageSize = Math.min(pageSize, 50)
  const regionParam = get('region')
  const initialRegion = splitRegionPath(regionParam)
  const [province, setProvince] = useState(initialRegion.province)
  const [city, setCity] = useState(initialRegion.city)
  const [salaryMin, setSalaryMin] = useState(() => get('salary_min'))
  const [salaryMax, setSalaryMax] = useState(() => get('salary_max'))

  const positionId = parseNumberParam(get('position_id'))
  const credentialId = parseNumberParam(get('credential_id'))
  const salaryMinParam = parseNumberParam(get('salary_min'))
  const salaryMaxParam = parseNumberParam(get('salary_max'))
  const experienceMin = parseNumberParam(get('experience_min'))
  const jobNature = get('job_nature')
  const availableIn = get('available_in')

  // URL 上的薪资筛选是事实源；浏览器前进/后退时同步输入框回显。
  useEffect(() => {
    setSalaryMin(get('salary_min'))
    setSalaryMax(get('salary_max'))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [salaryMinParam, salaryMaxParam])

  const queryParams = useMemo<RecruitResumeQueryParams>(() => {
    const params: RecruitResumeQueryParams = { page, page_size: clampedPageSize }
    if (regionParam) params.region = regionParam
    if (positionId !== undefined) params.position_id = positionId
    if (credentialId !== undefined) params.credential_id = credentialId
    if (salaryMinParam !== undefined) params.salary_min = salaryMinParam
    if (salaryMaxParam !== undefined) params.salary_max = salaryMaxParam
    if (experienceMin !== undefined) params.experience_min = experienceMin
    if (jobNature) params.job_nature = jobNature
    if (availableIn) params.available_in = availableIn
    return params
  }, [
    page, clampedPageSize, regionParam, positionId, credentialId,
    salaryMinParam, salaryMaxParam, experienceMin, jobNature, availableIn,
  ])

  const listQuery = useQuery({
    queryKey: [...recruitKeys.resumes, queryParams],
    queryFn: () => listRecruitResumes(queryParams),
    placeholderData: (previous) => previous,
  })
  const items = listQuery.data?.items ?? []
  const total = listQuery.data?.total ?? 0

  const positionsQuery = useRecruitPositionOptions()
  const credentialsQuery = useRecruitCredentialOptions()
  const positions = positionsQuery.data?.positions ?? []
  const credentials = credentialsQuery.data?.credentials ?? []
  const cityOptions = citiesOfRegion(province)

  function setFilter(key: string, value: string | number | null) {
    setParams({ [key]: value })
  }

  function handleProvinceChange(value: string) {
    const next = value === ALL_VALUE ? '' : value
    setProvince(next)
    setCity('')
    if (next && isMunicipalityRegion(next)) setParams({ region: next })
    else setParams({ region: null })
  }

  function handleCityChange(value: string) {
    const next = value === ALL_VALUE ? '' : value
    setCity(next)
    setParams({ region: next && province ? joinRegionPath([province, next]) : null })
  }

  function applySalaryFilters() {
    const minText = salaryMin.trim()
    const maxText = salaryMax.trim()
    const minValue = minText === '' ? null : Number(minText)
    const maxValue = maxText === '' ? null : Number(maxText)
    const invalid = (value: number | null) => value !== null && (!Number.isFinite(value) || value < 0)
    if (invalid(minValue) || invalid(maxValue)) {
      toast.error('请输入有效的薪资')
      return
    }
    setParams({ salary_min: minValue, salary_max: maxValue })
  }

  return (
    <Page>
      <PageHeader
        title='简历库'
        actions={
          <Button
            variant='outline'
            size='sm'
            onClick={() => void listQuery.refetch()}
            disabled={listQuery.isFetching}
          >
            {listQuery.isFetching && <Loader2 className='animate-spin' />}
            刷新
          </Button>
        }
      />
      <div className='flex flex-wrap items-center gap-2 rounded-xl border bg-card p-4'>
        <Select value={province || ALL_VALUE} onValueChange={handleProvinceChange}>
          <SelectTrigger className='w-36' aria-label='意向地区（省）'>
            <SelectValue placeholder='意向地区（省）' />
          </SelectTrigger>
          <SelectContent>
            <SelectGroup>
              <SelectItem value={ALL_VALUE}>全部省份</SelectItem>
              {REGION_PROVINCES.map((item) => (
                <SelectItem key={item.label} value={item.label}>{item.label}</SelectItem>
              ))}
            </SelectGroup>
          </SelectContent>
        </Select>
        {province && cityOptions.length > 0 && (
          <Select value={city || ALL_VALUE} onValueChange={handleCityChange}>
            <SelectTrigger className='w-32' aria-label='意向地区（市）'>
              <SelectValue placeholder='意向地区（市）' />
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                <SelectItem value={ALL_VALUE}>全部城市</SelectItem>
                {cityOptions.map((item) => (
                  <SelectItem key={item} value={item}>{item}</SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>
        )}
        <Select
          value={positionId !== undefined ? String(positionId) : ALL_VALUE}
          onValueChange={(value) => setFilter('position_id', value === ALL_VALUE ? null : Number(value))}
        >
          <SelectTrigger className='w-36' aria-label='期望岗位'>
            <SelectValue placeholder='期望岗位' />
          </SelectTrigger>
          <SelectContent>
            <SelectGroup>
              <SelectItem value={ALL_VALUE}>全部岗位</SelectItem>
              {positions.map((item) => (
                <SelectItem key={item.position_id} value={String(item.position_id)}>{item.name}</SelectItem>
              ))}
            </SelectGroup>
          </SelectContent>
        </Select>
        <Select
          value={credentialId !== undefined ? String(credentialId) : ALL_VALUE}
          onValueChange={(value) => setFilter('credential_id', value === ALL_VALUE ? null : Number(value))}
        >
          <SelectTrigger className='w-36' aria-label='证书'>
            <SelectValue placeholder='证书' />
          </SelectTrigger>
          <SelectContent>
            <SelectGroup>
              <SelectItem value={ALL_VALUE}>全部证书</SelectItem>
              {credentials.map((item) => (
                <SelectItem key={item.id} value={String(item.id)}>{item.name}</SelectItem>
              ))}
            </SelectGroup>
          </SelectContent>
        </Select>
        <Input
          type='number'
          min={0}
          placeholder='最低薪资'
          aria-label='最低薪资'
          className='w-28'
          value={salaryMin}
          onChange={(event) => setSalaryMin(event.target.value)}
          onBlur={applySalaryFilters}
          onKeyDown={(event) => {
            if (event.key === 'Enter') {
              event.preventDefault()
              applySalaryFilters()
            }
          }}
        />
        <Input
          type='number'
          min={0}
          placeholder='最高薪资'
          aria-label='最高薪资'
          className='w-28'
          value={salaryMax}
          onChange={(event) => setSalaryMax(event.target.value)}
          onBlur={applySalaryFilters}
          onKeyDown={(event) => {
            if (event.key === 'Enter') {
              event.preventDefault()
              applySalaryFilters()
            }
          }}
        />
        <Select
          value={experienceMin !== undefined ? String(experienceMin) : ALL_VALUE}
          onValueChange={(value) => setFilter('experience_min', value === ALL_VALUE ? null : Number(value))}
        >
          <SelectTrigger className='w-32' aria-label='经验年限'>
            <SelectValue placeholder='经验年限' />
          </SelectTrigger>
          <SelectContent>
            <SelectGroup>
              <SelectItem value={ALL_VALUE}>全部经验</SelectItem>
              {EXPERIENCE_OPTIONS.map((years) => (
                <SelectItem key={years} value={String(years)}>{years}年及以上</SelectItem>
              ))}
            </SelectGroup>
          </SelectContent>
        </Select>
        <Select
          value={jobNature || ALL_VALUE}
          onValueChange={(value) => setFilter('job_nature', value === ALL_VALUE ? null : value)}
        >
          <SelectTrigger className='w-32' aria-label='用工性质'>
            <SelectValue placeholder='用工性质' />
          </SelectTrigger>
          <SelectContent>
            <SelectGroup>
              <SelectItem value={ALL_VALUE}>全部性质</SelectItem>
              {JOB_NATURE_OPTIONS.map((item) => (
                <SelectItem key={item.value} value={item.value}>{item.label}</SelectItem>
              ))}
            </SelectGroup>
          </SelectContent>
        </Select>
        <Select
          value={availableIn || ALL_VALUE}
          onValueChange={(value) => setFilter('available_in', value === ALL_VALUE ? null : value)}
        >
          <SelectTrigger className='w-32' aria-label='到岗时间'>
            <SelectValue placeholder='到岗时间' />
          </SelectTrigger>
          <SelectContent>
            <SelectGroup>
              <SelectItem value={ALL_VALUE}>全部时间</SelectItem>
              {AVAILABLE_IN_OPTIONS.map((item) => (
                <SelectItem key={item.value} value={item.value}>{item.label}</SelectItem>
              ))}
            </SelectGroup>
          </SelectContent>
        </Select>
        {positionsQuery.isError && (
          <span className='text-xs text-destructive'>
            岗位选项加载失败
            <button type='button' className='ml-1 underline' onClick={() => void positionsQuery.refetch()}>重试</button>
          </span>
        )}
        {credentialsQuery.isError && (
          <span className='text-xs text-destructive'>
            证书选项加载失败
            <button type='button' className='ml-1 underline' onClick={() => void credentialsQuery.refetch()}>重试</button>
          </span>
        )}
      </div>
      {listQuery.isPending ? (
        <ResumeGridSkeleton />
      ) : listQuery.isError ? (
        <PageError
          title='简历加载失败'
          description='网络或服务端异常，可重试'
          onRetry={() => void listQuery.refetch()}
          retrying={listQuery.isFetching}
        />
      ) : (
        <>
          {items.length === 0 ? (
            <EmptyState title='暂无公开简历' />
          ) : (
            <div className='grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4'>
              {items.map((item) => (
                <ResumeCard key={item.user_id} item={item} />
              ))}
            </div>
          )}
          {total > 0 && (
            <PaginationBar
              page={page}
              pageSize={clampedPageSize}
              total={total}
              onPageChange={setPage}
              onPageSizeChange={(value) => setPageSize(value > 50 ? 50 : value)}
            />
          )}
        </>
      )}
    </Page>
  )
}
