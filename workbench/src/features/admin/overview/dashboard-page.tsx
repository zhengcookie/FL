import { useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import { ArrowRight, BookOpen, Calendar, Clock, GraduationCap, type LucideIcon } from 'lucide-react'
import { Bar, BarChart, LabelList, XAxis, YAxis } from 'recharts'
import { adminApi } from '@/api/admin'
import { AppLink } from '@/components/app-link'
import { PageError } from '@/components/feedback-states'
import { Page, PageHeader } from '@/components/page'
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
  ItemGroup,
  ItemMedia,
  ItemTitle,
} from '@/components/ui/item'
import { Skeleton } from '@/components/ui/skeleton'
import { visibleNavPages } from '@/config/pages'
import { useAuthStore } from '@/stores/auth-store'
import { formatDurationCompact } from './format'

const SHORTCUT_SECTIONS: ReadonlyArray<{ title: string; ids: readonly string[] }> = [
  { title: '审核处理', ids: ['ProfileReview', 'ContributionManage', 'QuestionReview', 'ChapterReview'] },
  { title: '常用管理', ids: ['HrwaiUserManage', 'CourseCatalog', 'ForumManage', 'AdminFeedbackManage'] },
]

const COURSE_CHART_CONFIG = {
  value: { label: '学习人数', color: 'var(--chart-1)' },
} satisfies ChartConfig

type ShortcutItem = {
  key: string
  title: string
  href: string
  icon: LucideIcon
}

function shortenChartLabel(value: string): string {
  return value.length > 8 ? `${value.slice(0, 8)}…` : value
}

export function AdminDashboardPage() {
  const role = useAuthStore((state) => state.profile?.role ?? '')
  const capabilities = useAuthStore((state) => state.capabilities)
  const availablePages = useMemo(() => visibleNavPages('admin', role, capabilities), [role, capabilities])

  const statisticsLink = availablePages.find((page) => page.id === 'Statistics')
  const statsQuery = useQuery({
    queryKey: ['admin', 'statistics'],
    queryFn: () => adminApi.getStatistics(),
    enabled: Boolean(statisticsLink),
  })

  const overview = statsQuery.data?.overview
  const topCourses = useMemo(() => {
    const stats = statsQuery.data?.course_stats ?? []
    return [...stats]
      .sort((a, b) => b.study_count - a.study_count)
      .slice(0, 5)
      .map((course) => ({
        key: String(course.course_id),
        label: course.name || '未命名课程',
        value: Math.max(0, course.study_count),
      }))
  }, [statsQuery.data])

  const stats = useMemo(
    () => [
      { label: '学员总数', value: overview?.total_students ?? 0, icon: GraduationCap },
      { label: '今日活跃学员', value: overview?.active_today ?? 0, icon: Calendar },
      { label: '课程总数', value: overview?.total_courses ?? 0, icon: BookOpen },
      { label: '总学习时长', value: formatDurationCompact(overview?.total_study_duration ?? 0), icon: Clock },
    ],
    [overview]
  )

  const shortcutPanels = useMemo(
    () =>
      SHORTCUT_SECTIONS.map((section) => ({
        title: section.title,
        items: section.ids.flatMap((id): ShortcutItem[] => {
          const page = availablePages.find((candidate) => candidate.id === id)
          const icon = page?.nav?.icon
          return page && icon ? [{ key: page.id, title: page.title, href: page.path, icon }] : []
        }),
      })).filter((section) => section.items.length > 0),
    [availablePages]
  )

  const hasShortcuts = shortcutPanels.length > 0

  return (
    <Page>
      <PageHeader
        title='工作台'
        actions={
          statisticsLink ? (
            <Button asChild>
              <AppLink href={statisticsLink.path}>
                查看统计分析
                <ArrowRight data-icon='inline-end' />
              </AppLink>
            </Button>
          ) : undefined
        }
      />

      {statisticsLink && (
        <section aria-label='统计摘要' className='flex flex-col gap-4'>
          {statsQuery.isPending ? (
            <>
              <div className='grid gap-4 sm:grid-cols-2 xl:grid-cols-4'>
                {Array.from({ length: 4 }).map((_, index) => (
                  <Skeleton key={index} className='h-28 rounded-xl' />
                ))}
              </div>
              <Skeleton className='h-[280px] rounded-xl' />
            </>
          ) : statsQuery.isError ? (
            <PageError
              title='统计摘要加载失败'
              description='网络或服务端异常，可重试'
              onRetry={() => void statsQuery.refetch()}
              retrying={statsQuery.isFetching}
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
              <Card>
                <CardHeader>
                  <CardTitle>课程学习热度</CardTitle>
                </CardHeader>
                <CardContent>
                  {topCourses.length === 0 ? (
                    <Empty className='w-full'>
                      <EmptyHeader>
                        <EmptyTitle>暂无课程学习数据</EmptyTitle>
                      </EmptyHeader>
                    </Empty>
                  ) : (
                    <>
                      <ChartContainer
                        config={COURSE_CHART_CONFIG}
                        className='aspect-auto h-[260px] w-full'
                        role='img'
                        aria-label='课程学习人数条形图'
                      >
                        <BarChart data={topCourses} layout='vertical' margin={{ left: 4, right: 48 }}>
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
                      <ul className='sr-only' aria-label='课程学习人数'>
                        {topCourses.map((item) => (
                          <li key={item.key}>
                            {item.label}：{item.value.toLocaleString('zh-CN')} 人学习
                          </li>
                        ))}
                      </ul>
                    </>
                  )}
                </CardContent>
              </Card>
            </>
          )}
        </section>
      )}

      {hasShortcuts && (
        <div className={shortcutPanels.length > 1 ? 'grid grid-cols-1 gap-4 lg:grid-cols-2' : 'grid grid-cols-1 gap-4'}>
          {shortcutPanels.map((panel) => (
            <Card key={panel.title} className='min-w-0'>
              <CardHeader>
                <CardTitle>{panel.title}</CardTitle>
              </CardHeader>
              <CardContent className='px-2'>
                <ItemGroup className='gap-1'>
                  {panel.items.map((item) => {
                    const Icon = item.icon
                    return (
                      <Item key={item.key} asChild size='sm' className='hover:bg-accent/50'>
                        <AppLink href={item.href}>
                          <ItemMedia variant='icon'>
                            <Icon />
                          </ItemMedia>
                          <ItemContent>
                            <ItemTitle className='min-w-0 truncate'>{item.title}</ItemTitle>
                          </ItemContent>
                          <ItemActions>
                            <ArrowRight className='size-4 text-muted-foreground' aria-hidden='true' />
                          </ItemActions>
                        </AppLink>
                      </Item>
                    )
                  })}
                </ItemGroup>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {!hasShortcuts && !statisticsLink && (
        <Empty className='w-full'>
          <EmptyHeader>
            <EmptyTitle>暂无可用功能</EmptyTitle>
          </EmptyHeader>
        </Empty>
      )}
    </Page>
  )
}
