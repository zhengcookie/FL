import { createFileRoute } from '@tanstack/react-router'
import { guardAuthenticated } from '@/app/auth-guards'
import { AuthenticatedLayout } from '@/components/layout/authenticated-layout'
import { FullPageLoader } from '@/components/feedback-states'

export const Route = createFileRoute('/_authenticated')({
  beforeLoad: guardAuthenticated,
  component: AuthenticatedLayout,
  pendingComponent: () => <FullPageLoader label='正在验证登录态…' />,
})
