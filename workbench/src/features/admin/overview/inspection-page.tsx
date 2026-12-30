import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { inspectionApi } from '@/api/inspection'
import { PageError } from '@/components/feedback-states'
import { Page, PageHeader } from '@/components/page'
import { SectionCard } from '@/components/section-card'
import { Skeleton } from '@/components/ui/skeleton'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { InspectionJobsTab } from './inspection-jobs-tab'
import { InspectionPointsTab } from './inspection-points-tab'
import { InspectionRecruitingTab } from './inspection-recruiting-tab'

export function InspectionPage() {
  const [activePanel, setActivePanel] = useState<'points' | 'recruiting' | 'jobs'>('points')
  const countQuery = useQuery({
    queryKey: ['admin', 'inspection', 'deleted-after-accepted'],
    queryFn: () => inspectionApi.deletedAfterAccepted(),
  })

  return (
    <Page>
      <PageHeader title='巡检视图' />
      <SectionCard>
        <div className='text-sm text-muted-foreground'>删除已解决帖计数</div>
        {countQuery.isPending ? (
          <Skeleton className='mt-1 h-8 w-20' />
        ) : countQuery.isError ? (
          <PageError
            className='mt-2'
            title='计数加载失败'
            description='网络或服务端异常，可重试'
            onRetry={() => void countQuery.refetch()}
            retrying={countQuery.isFetching}
          />
        ) : (
          <div className='mt-1 text-2xl font-bold text-foreground'>{countQuery.data?.count ?? 0}</div>
        )}
        <div className='mt-1 text-xs text-muted-foreground'>楼主删除自己已解决的帖子时累加，不自动惩罚、不回滚积分</div>
      </SectionCard>

      <Tabs value={activePanel} onValueChange={(value) => setActivePanel(value as 'points' | 'recruiting' | 'jobs')}>
        <TabsList>
          <TabsTrigger value='points'>积分</TabsTrigger>
          <TabsTrigger value='recruiting'>招聘留痕</TabsTrigger>
          <TabsTrigger value='jobs'>职位治理</TabsTrigger>
        </TabsList>
        <TabsContent value='points'><InspectionPointsTab /></TabsContent>
        <TabsContent value='recruiting'><InspectionRecruitingTab /></TabsContent>
        <TabsContent value='jobs'><InspectionJobsTab /></TabsContent>
      </Tabs>
    </Page>
  )
}
