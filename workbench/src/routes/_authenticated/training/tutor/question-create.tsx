import { createFileRoute } from '@tanstack/react-router'
import { PageRoute } from '@/app/page-registry'

export const Route = createFileRoute('/_authenticated/training/tutor/question-create')({
  component: () => <PageRoute pageId='TutorQuestionCreate' />,
})
