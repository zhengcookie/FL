import { lazy } from 'react'
import type { ComponentType, LazyExoticComponent } from 'react'

export const adminOpsRegistry: Record<string, LazyExoticComponent<ComponentType>> = {
  ForumManage: lazy(() => import('./forum-page').then((module) => ({ default: module.ForumManagePage }))),
  ContributionManage: lazy(() => import('./contributions-page').then((module) => ({ default: module.ContributionManagePage }))),
  AdminFaqManage: lazy(() => import('./faq-page').then((module) => ({ default: module.FaqManagePage }))),
  AdminFeedbackManage: lazy(() => import('./feedback-page').then((module) => ({ default: module.FeedbackManagePage }))),
  ContentGenerate: lazy(() => import('./content-generate-page').then((module) => ({ default: module.ContentGeneratePage }))),
}
