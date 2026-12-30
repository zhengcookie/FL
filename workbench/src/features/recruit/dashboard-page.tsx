import { useQuery } from '@tanstack/react-query'
import { ArrowRight, Briefcase, CheckCircle2, FileText, MessageSquare } from 'lucide-react'
import { Page, PageHeader } from '@/components/page'
import { AppLink } from '@/components/app-link'
import { StatusBadge } from '@/components/status-badge'
import { PageError } from '@/components/feedback-states'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Empty, EmptyHeader, EmptyTitle } from '@/components/ui/empty'
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemTitle,
} from '@/components/ui/item'
import { Skeleton } from '@/components/ui/skeleton'
import { recruitApi, type RecruitContactRequest, type RecruitResumeItem } from '@/api/recruit'
import { jobApi } from '@/api/job'
import { formatDateTime } from '@/lib/format'
import { contactBadge, describeContactRequest } from '@/utils/contactRequestStatus'
import { recruitKeys } from './api'
import { RECRUIT_PATHS } from './paths'

const REQUEST_PAGE_SIZE = 100
const REQUEST_MAX_PAGES = 5

interface RecruitDashboardBundle {
  resumes: { items: RecruitResumeItem[]; total: number }
  requests: { items: RecruitContactRequest[]; total: number; truncated: boolean }
  jobsTotal: number
}

async function fetchAllRequests(): Promise<RecruitDashboardBundle['requests']> {
  const all: RecruitContactRequest[] = []
  let total = 0
  for (let page = 1; page <= REQUEST_MAX_PAGES; page += 1) {
    const res = await recruitApi.listMyRequests({ page, page_size: REQUEST_PAGE_SIZE })
    const items = res?.items ?? []
    total = typeof res?.total === 'number' ? res.total : Math.max(total, all.length + items.length)
    all.push(...items)
    if (items.length < REQUEST_PAGE_SIZE || all.length >= total) break
  }
  return { items: all, total, truncated: all.length < total }
}

async function fetchDashboard(): Promise<RecruitDashboardBundle> {
  const [resumeRes, requestBundle, jobRes] = await Promise.all([
    recruitApi.listResumes({ page: 1, page_size: 5 }),
    fetchAllRequests(),
    jobApi.listMyJobs({ page: 1, page_size: 1 }),
  ])
  return {
    resumes: { items: resumeRes?.items ?? [], total: resumeRes?.total ?? 0 },
    requests: requestBundle,
    jobsTotal: jobRes?.total ?? 0,
  }
}

export function RecruitDashboardPage() {
  const query = useQuery({ queryKey: recruitKeys.dashboard, queryFn: fetchDashboard })
  const data = query.data
  const requests = data?.requests.items ?? []
  const pendingCount = requests.filter((item) => item.status === 'pending').length
  const approvedCount = requests.filter((item) => item.status === 'approved').length
  const stats = data
    ? [
        { label: '简历库', value: `${data.resumes.total} 份`, icon: FileText },
        { label: '待同意申请', value: `${pendingCount} 条`, icon: MessageSquare },
        { label: '已同意申请', value: `${approvedCount} 条`, icon: CheckCircle2 },
        { label: '我的职位', value: `${data.jobsTotal} 个`, icon: Briefcase },
      ]
    : []

  return (
    <Page>
      <PageHeader
        title='招聘工作台'
        actions={
          <>
            <Button asChild size='sm'>
              <AppLink href={RECRUIT_PATHS.resumes}>
                浏览简历
                <ArrowRight data-icon='inline-end' />
              </AppLink>
            </Button>
            <Button asChild size='sm' variant='outline'>
              <AppLink href={RECRUIT_PATHS.jobs}>
                管理职位
                <ArrowRight data-icon='inline-end' />
              </AppLink>
            </Button>
          </>
        }
      />

      {query.isPending ? (
        <div className='flex flex-col gap-4'>
          <div className='grid gap-4 sm:grid-cols-2 xl:grid-cols-4'>
            {Array.from({ length: 4 }).map((_, index) => (
              <Skeleton key={index} className='h-28 rounded-xl' />
            ))}
          </div>
          <div className='grid gap-4 lg:grid-cols-7'>
            <Skeleton className='h-[320px] rounded-xl lg:col-span-4' />
            <Skeleton className='h-[320px] rounded-xl lg:col-span-3' />
          </div>
        </div>
      ) : query.isError ? (
        <PageError
          title='工作台加载失败'
          description='网络或服务端异常，可重试'
          onRetry={() => void query.refetch()}
          retrying={query.isFetching}
        />
      ) : data ? (
        <div className='flex flex-col gap-4'>
          <div className='grid gap-4 sm:grid-cols-2 xl:grid-cols-4'>
            {stats.map(({ label, value, icon: Icon }) => (
              <Card key={label}>
                <CardHeader>
                  <CardDescription>{label}</CardDescription>
                  <CardTitle className='text-2xl font-semibold tabular-nums'>{value}</CardTitle>
                  <CardAction>
                    <Icon className='size-4 text-muted-foreground' />
                  </CardAction>
                </CardHeader>
              </Card>
            ))}
          </div>
          {data.requests.truncated && (
            <p className='text-xs text-muted-foreground'>
              状态统计基于已载入的 {data.requests.items.length} 条申请
            </p>
          )}
          <div className='grid gap-4 lg:grid-cols-7'>
            <Card className='min-w-0 lg:col-span-4'>
              <CardHeader>
                <CardTitle>最近联系申请</CardTitle>
                <CardAction>
                  <Button asChild variant='link' size='sm'>
                    <AppLink href={RECRUIT_PATHS.requests}>
                      查看全部
                      <ArrowRight data-icon='inline-end' />
                    </AppLink>
                  </Button>
                </CardAction>
              </CardHeader>
              <CardContent className='px-2'>
                {data.requests.items.length === 0 ? (
                  <Empty className='w-full'>
                    <EmptyHeader>
                      <EmptyTitle>暂无联系申请</EmptyTitle>
                    </EmptyHeader>
                  </Empty>
                ) : (
                  <ItemGroup className='gap-1'>
                    {data.requests.items.slice(0, 5).map((item) => {
                      const status = describeContactRequest(item.status)
                      const subtitle = [item.message, item.created_at ? formatDateTime(item.created_at) : '']
                        .filter(Boolean)
                        .join(' · ')
                      return (
                        <Item
                          key={item.id}
                          asChild
                          size='sm'
                          className='items-start hover:bg-accent/50'
                        >
                          <AppLink href={RECRUIT_PATHS.requests}>
                            <ItemContent>
                              <ItemTitle className='min-w-0 truncate'>学员 #{item.student_user_id}</ItemTitle>
                              {subtitle && <ItemDescription>{subtitle}</ItemDescription>}
                            </ItemContent>
                            <ItemActions>
                              <StatusBadge label={status.label} tone={status.tone} />
                            </ItemActions>
                          </AppLink>
                        </Item>
                      )
                    })}
                  </ItemGroup>
                )}
              </CardContent>
            </Card>
            <Card className='min-w-0 lg:col-span-3'>
              <CardHeader>
                <CardTitle>最近公开简历</CardTitle>
                <CardAction>
                  <Button asChild variant='link' size='sm'>
                    <AppLink href={RECRUIT_PATHS.resumes}>
                      进入简历库
                      <ArrowRight data-icon='inline-end' />
                    </AppLink>
                  </Button>
                </CardAction>
              </CardHeader>
              <CardContent className='px-2'>
                {data.resumes.items.length === 0 ? (
                  <Empty className='w-full'>
                    <EmptyHeader>
                      <EmptyTitle>暂无公开简历</EmptyTitle>
                    </EmptyHeader>
                  </Empty>
                ) : (
                  <ItemGroup className='gap-1'>
                    {data.resumes.items.slice(0, 5).map((item) => {
                      const contact = contactBadge(item.contact_state)
                      const region = (item.expected_regions ?? []).filter(Boolean).slice(0, 2).join(' / ')
                      const subtitle = [item.expected_position_extra || '期望职位未填写', region]
                        .filter(Boolean)
                        .join(' · ')
                      return (
                        <Item
                          key={item.user_id}
                          asChild
                          size='sm'
                          className='items-start hover:bg-accent/50'
                        >
                          <AppLink href={RECRUIT_PATHS.resumeDetail(item.user_id)}>
                            <ItemContent>
                              <ItemTitle className='min-w-0 truncate'>
                                {item.real_name || item.real_name_masked || '匿名学员'}
                              </ItemTitle>
                              {subtitle && <ItemDescription>{subtitle}</ItemDescription>}
                            </ItemContent>
                            {contact && (
                              <ItemActions>
                                <StatusBadge label={contact.label} tone={contact.tone} />
                              </ItemActions>
                            )}
                          </AppLink>
                        </Item>
                      )
                    })}
                  </ItemGroup>
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      ) : null}
    </Page>
  )
}
