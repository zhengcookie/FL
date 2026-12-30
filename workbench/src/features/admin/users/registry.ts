import { lazy } from 'react'
import type { ComponentType, LazyExoticComponent } from 'react'

export const adminUsersRegistry: Record<string, LazyExoticComponent<ComponentType>> = {
  HrwaiUserManage: lazy(() => import('./users-page').then((m) => ({ default: m.UsersPage }))),
  TutorManage: lazy(() => import('./tutors-page').then((m) => ({ default: m.TutorsPage }))),
  RecruiterManage: lazy(() => import('./recruiters-page').then((m) => ({ default: m.RecruitersPage }))),
  AdminRoleManage: lazy(() => import('./roles-page').then((m) => ({ default: m.AdminRolesPage }))),
  AdminAccountManage: lazy(() => import('./accounts-page').then((m) => ({ default: m.AdminAccountsPage }))),
  ProfileReview: lazy(() => import('./profile-review-page').then((m) => ({ default: m.ProfileReviewPage }))),
}
