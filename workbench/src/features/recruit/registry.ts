import { lazy } from 'react'
import type { ComponentType, LazyExoticComponent } from 'react'

export const recruitRegistry: Record<string, LazyExoticComponent<ComponentType>> = {
  RecruitDashboard: lazy(() => import('./dashboard-page').then((m) => ({ default: m.RecruitDashboardPage }))),
  RecruitJobManage: lazy(() => import('./job-manage-page').then((m) => ({ default: m.RecruitJobManagePage }))),
  RecruitApplicationList: lazy(() => import('./application-list-page').then((m) => ({ default: m.RecruitApplicationListPage }))),
  RecruitResumes: lazy(() => import('./resumes-page').then((m) => ({ default: m.RecruitResumesPage }))),
  RecruitResumeDetail: lazy(() => import('./resume-detail-page').then((m) => ({ default: m.RecruitResumeDetailPage }))),
  RecruitRequests: lazy(() => import('./requests-page').then((m) => ({ default: m.RecruitRequestsPage }))),
}
