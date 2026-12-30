import { createFileRoute } from '@tanstack/react-router'
import { guardLogin } from '@/app/auth-guards'
import { LoginPage } from '@/features/auth/login-page'
import { FullPageLoader } from '@/components/feedback-states'

export const Route = createFileRoute('/(auth)/login')({
  beforeLoad: guardLogin,
  component: LoginPage,
  pendingComponent: () => <FullPageLoader label='正在检查登录态…' />,
})
