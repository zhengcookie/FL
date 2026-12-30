import { lazy } from 'react'
import type { ComponentType, LazyExoticComponent } from 'react'

export const tutorCoursesRegistry: Record<string, LazyExoticComponent<ComponentType>> = {
  TutorDashboard: lazy(() =>
    import('./dashboard-page').then((m) => ({ default: m.TutorDashboardPage }))
  ),
  TutorCourses: lazy(() =>
    import('./courses-page').then((m) => ({ default: m.TutorCoursesPage }))
  ),
  TutorChapterManage: lazy(() =>
    import('./chapter-manage-page').then((m) => ({ default: m.TutorChapterManagePage }))
  ),
  TutorChapterEdit: lazy(() =>
    import('./chapter-edit-page').then((m) => ({ default: m.TutorChapterEditPage }))
  ),
}
