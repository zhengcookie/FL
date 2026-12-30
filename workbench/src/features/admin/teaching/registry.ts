import { lazy } from 'react'
import type { ComponentType, LazyExoticComponent } from 'react'

export const adminTeachingRegistry: Record<string, LazyExoticComponent<ComponentType>> = {
  CourseCatalog: lazy(() => import('./course-catalog-page').then((m) => ({ default: m.CourseCatalogPage }))),
  PositionManage: lazy(() => import('./positions-page').then((m) => ({ default: m.PositionsPage }))),
  CredentialManage: lazy(() => import('./credentials-page').then((m) => ({ default: m.CredentialsPage }))),
  QuestionReview: lazy(() => import('./question-review-page').then((m) => ({ default: m.QuestionReviewPage }))),
  ChapterReview: lazy(() => import('./chapter-review-page').then((m) => ({ default: m.ChapterReviewPage }))),
}