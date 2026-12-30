import { FileQuestion, Home } from 'lucide-react'
import { useWorkspace } from '@/app/workspace-context'
import { resolveLandingPath } from '@/config/pages'
import { useAuthStore } from '@/stores/auth-store'
import { AppLink } from '@/components/app-link'
import { Button } from '@/components/ui/button'
import {
  Empty,
  EmptyContent,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@/components/ui/empty'

export function NotFoundPage() {
  const workspace = useWorkspace()
  const profile = useAuthStore((state) => state.profile)
  const capabilities = useAuthStore((state) => state.capabilities)
  const home = resolveLandingPath(workspace, profile?.role ?? '', capabilities)

  return (
    <Empty className='min-h-svh'>
      <EmptyHeader>
        <EmptyMedia variant='icon'>
          <FileQuestion />
        </EmptyMedia>
        <EmptyTitle>页面不存在</EmptyTitle>
      </EmptyHeader>
      <EmptyContent>
        <Button asChild>
          <AppLink href={home}>
            <Home data-icon='inline-start' /> 返回工作台
          </AppLink>
        </Button>
      </EmptyContent>
    </Empty>
  )
}
