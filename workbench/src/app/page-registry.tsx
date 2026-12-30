import { lazy, Suspense, type ComponentType, type LazyExoticComponent } from 'react'
import { FullPageLoader, PageError } from '@/components/feedback-states'
import { adminUsersRegistry } from '@/features/admin/users/registry'
import { adminTeachingRegistry } from '@/features/admin/teaching/registry'
import { adminOpsRegistry } from '@/features/admin/ops/registry'
import { adminOverviewRegistry } from '@/features/admin/overview/registry'
import { adminSystemRegistry } from '@/features/admin/system/registry'
import { tutorCoursesRegistry } from '@/features/tutor/courses/registry'
import { tutorMaterialsRegistry } from '@/features/tutor/materials/registry'
import { recruitRegistry } from '@/features/recruit/registry'

const NoAccessPage = lazy(() => import('@/features/core/no-access-page').then((m) => ({ default: m.NoAccessPage })))

/** 页面实现按 id 懒加载；每个业务域只更新自己的 registry。 */
export const PAGE_COMPONENTS: Record<string, LazyExoticComponent<ComponentType>> = {
  ...adminUsersRegistry,
  ...adminTeachingRegistry,
  ...adminOpsRegistry,
  ...adminOverviewRegistry,
  ...adminSystemRegistry,
  ...tutorCoursesRegistry,
  ...tutorMaterialsRegistry,
  ...recruitRegistry,
  AdminNoAccess: NoAccessPage,
  TutorNoAccess: NoAccessPage,
  RecruitNoAccess: NoAccessPage,
}

export function PageRoute({ pageId }: { pageId: string }) {
  const Component = PAGE_COMPONENTS[pageId]
  if (!Component) {
    return (
      <div className='p-8'>
        <PageError title='页面未注册' description={`页面 ${pageId} 尚未接入工作台，请刷新或联系管理员。`} />
      </div>
    )
  }
  return (
    <Suspense fallback={<div className='p-8'><FullPageLoader /></div>}>
      <Component />
    </Suspense>
  )
}
