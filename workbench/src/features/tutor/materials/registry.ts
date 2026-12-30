import { lazy } from 'react'
import type { ComponentType, LazyExoticComponent } from 'react'

export const tutorMaterialsRegistry: Record<string, LazyExoticComponent<ComponentType>> = {
  TutorQuestionManage: lazy(() => import('./question-manage-page').then((m) => ({ default: m.TutorQuestionManagePage }))),
  TutorQuestionCreate: lazy(() => import('./question-create-page').then((m) => ({ default: m.TutorQuestionCreatePage }))),
  TutorQuestionTags: lazy(() => import('./question-tags-page').then((m) => ({ default: m.TutorQuestionTagsPage }))),
  TutorFileLibrary: lazy(() => import('./file-library-page').then((m) => ({ default: m.TutorFileLibraryPage })))
}