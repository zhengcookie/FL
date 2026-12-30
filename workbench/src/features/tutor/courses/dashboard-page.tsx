import { useQuery } from '@tanstack/react-query'
import { ArrowRight, BookOpen, GraduationCap, Layers, Wrench } from 'lucide-react'
import { Bar, BarChart, LabelList, XAxis, YAxis } from 'recharts'
import { fetchTutorDashboardCourses } from './api'
import { tutorKeys } from './query-keys'
import { Page, PageHeader } from '@/components/page'
import { PageError } from '@/components/feedback-states'
import { StatusBadge } from '@/components/status-badge'
import { AppLink } from '@/components/app-link'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from '@/components/ui/chart'
import { Empty, EmptyHeader, EmptyTitle } from '@/components/ui/empty'
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemMedia,
  ItemTitle,
} from '@/components/ui/item'
import { Skeleton } from '@/components/ui/skeleton'

const STUDENT_CHART_CONFIG = {
  value: { label: '学员人数', color: 'var(--chart-1)' },
} satisfies ChartConfig

function shortenChartLabel(value: string): string {
  return value.length > 8 ? `${value.slice(0, 8)}…` : value
}

export function TutorDashboardPage() {
  const query = useQuery({ queryKey: tutorKeys.dashboard(), queryFn: fetchTutorDashboardCourses })
  const courses = query.data?.courses ?? []
  const total = query.data?.total ?? 0
  const statsTruncated = total > courses.length

  const chapterCount = courses.reduce((sum, course) => sum + (course.chapter_count ?? 0), 0)
  const studentCount = courses.reduce((sum, course) => sum + (course.student_count ?? 0), 0)
  const claimedCount = courses.filter((course) => course.claimed_by_me).length
  const recentCourses = courses.slice(0, 6)
  const distribution = [...courses]
    .sort((a, b) => (b.student_count ?? 0) - (a.student_count ?? 0))
    .slice(0, 5)
    .map((course) => ({
      key: String(course.course_id),
      label: course.name || '未命名课程',
      value: Math.max(0, course.student_count ?? 0),
    }))

  const stats = [
    { label: '课程总数', value: `${total} 门`, icon: BookOpen },
    { label: '章节总数', value: `${chapterCount} 章`, icon: Layers },
    { label: '学员总数', value: `${studentCount} 人`, icon: GraduationCap },
    { label: '已认领课程', value: `${claimedCount} 门`, icon: Wrench },
  ]

  return (
    <Page>
      <PageHeader
        title='讲师工作台'
        actions={
          <Button asChild>
            <AppLink href='/training/tutor/courses'>
              管理课程
              <ArrowRight data-icon='inline-end' />
            </AppLink>
          </Button>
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
          title='页面加载失败'
          description='网络或服务端异常，可重试'
          onRetry={() => void query.refetch()}
          retrying={query.isFetching}
        />
      ) : (
        <>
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
          {statsTruncated && (
            <p className='text-xs text-muted-foreground'>统计基于已载入的 {courses.length} 门课程</p>
          )}

          <div className='grid grid-cols-1 gap-4 lg:grid-cols-7'>
            <Card className='min-w-0 lg:col-span-4'>
              <CardHeader>
                <CardTitle>我的课程</CardTitle>
                <CardAction>
                  <Button asChild variant='link' size='sm'>
                    <AppLink href='/training/tutor/courses'>
                      查看全部
                      <ArrowRight data-icon='inline-end' />
                    </AppLink>
                  </Button>
                </CardAction>
              </CardHeader>
              <CardContent className='px-2'>
                {recentCourses.length === 0 ? (
                  <Empty className='w-full'>
                    <EmptyHeader>
                      <EmptyTitle>暂无课程</EmptyTitle>
                    </EmptyHeader>
                  </Empty>
                ) : (
                  <ItemGroup className='gap-1'>
                    {recentCourses.map((course) => (
                      <Item
                        key={course.course_id}
                        asChild
                        size='sm'
                        className='hover:bg-accent/50'
                      >
                        <AppLink href={`/training/tutor/course/${course.course_id}/chapters`}>
                          <ItemMedia variant='icon'>
                            <BookOpen />
                          </ItemMedia>
                          <ItemContent>
                            <ItemTitle className='min-w-0 truncate'>
                              {course.name || '未命名课程'}
                            </ItemTitle>
                            <ItemDescription>
                              {course.chapter_count ?? 0} 章 · {course.student_count ?? 0} 名学员
                            </ItemDescription>
                          </ItemContent>
                          <ItemActions>
                            {course.claimed_by_me && <StatusBadge label='已认领' tone='info' />}
                            <ArrowRight className='size-4 text-muted-foreground' aria-hidden='true' />
                          </ItemActions>
                        </AppLink>
                      </Item>
                    ))}
                  </ItemGroup>
                )}
              </CardContent>
            </Card>

            <Card className='min-w-0 lg:col-span-3'>
              <CardHeader>
                <CardTitle>学员分布</CardTitle>
              </CardHeader>
              <CardContent>
                {distribution.length === 0 ? (
                  <Empty className='w-full'>
                    <EmptyHeader>
                      <EmptyTitle>暂无学员数据</EmptyTitle>
                    </EmptyHeader>
                  </Empty>
                ) : (
                  <>
                    <ChartContainer
                      config={STUDENT_CHART_CONFIG}
                      className='aspect-auto h-[260px] w-full'
                      role='img'
                      aria-label='课程学员人数条形图'
                    >
                      <BarChart data={distribution} layout='vertical' margin={{ left: 4, right: 48 }}>
                        <XAxis type='number' dataKey='value' hide />
                        <YAxis
                          type='category'
                          dataKey='label'
                          width={112}
                          tickLine={false}
                          axisLine={false}
                          tickMargin={8}
                          tickFormatter={(value) => shortenChartLabel(String(value))}
                        />
                        <ChartTooltip content={<ChartTooltipContent labelKey='label' nameKey='value' />} />
                        <Bar dataKey='value' fill='var(--color-value)' radius={[0, 4, 4, 0]} barSize={16}>
                          <LabelList
                            dataKey='value'
                            position='right'
                            offset={8}
                            className='fill-muted-foreground'
                            formatter={(value) => Number(value).toLocaleString('zh-CN')}
                          />
                        </Bar>
                      </BarChart>
                    </ChartContainer>
                    <ul className='sr-only' aria-label='课程学员人数'>
                      {distribution.map((item) => (
                        <li key={item.key}>
                          {item.label}：{item.value.toLocaleString('zh-CN')} 名学员
                        </li>
                      ))}
                    </ul>
                  </>
                )}
              </CardContent>
            </Card>
          </div>
        </>
      )}
    </Page>
  )
}
