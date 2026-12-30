import { createFileRoute } from '@tanstack/react-router'
import { PageRoute } from '@/app/page-registry'

export const Route = createFileRoute('/_authenticated/training/tutor/course/$courseId/chapter/$chapterId')({
  component: () => <PageRoute pageId='TutorChapterEdit' />,
})
