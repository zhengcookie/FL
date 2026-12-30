import { useEffect } from 'react'
import { Outlet, createRootRouteWithContext, useRouter } from '@tanstack/react-router'
import { RefreshCw, TriangleAlert } from 'lucide-react'
import { Toaster } from '@/components/ui/sonner'
import { Button } from '@/components/ui/button'
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@/components/ui/empty'
import { NavigationProgress } from '@/components/navigation-progress'
import { FullPageLoader } from '@/components/feedback-states'
import { NotFoundPage } from '@/components/not-found'
import { useAuthStore } from '@/stores/auth-store'
import { SESSION_EXPIRED_EVENT } from '@/lib/session'
import { isLoginPath } from '@/lib/workspace'
import type { RouterContext } from '@/app/router-context'

function SessionExpiredWatcher() {
  const router = useRouter()
  useEffect(() => {
    const onExpired = () => {
      const path = window.location.pathname + window.location.search
      useAuthStore.getState().handleSessionExpired()
      if (isLoginPath(window.location.pathname)) return
      const query = new URLSearchParams({ redirect: path })
      void router.navigate({ href: '/login?' + query.toString(), replace: true })
    }
    window.addEventListener(SESSION_EXPIRED_EVENT, onExpired)
    return () => window.removeEventListener(SESSION_EXPIRED_EVENT, onExpired)
  }, [router])
  return null
}

function RootError({ error, reset }: { error: unknown; reset: () => void }) {
  const router = useRouter()
  return (
    <Empty className='min-h-svh' role='alert'>
      <EmptyHeader>
        <EmptyMedia variant='icon'>
          <TriangleAlert />
        </EmptyMedia>
        <EmptyTitle>页面出错</EmptyTitle>
        <EmptyDescription>
          {error instanceof Error && error.message ? error.message : '发生了意外错误，请稍后重试。'}
        </EmptyDescription>
      </EmptyHeader>
      <EmptyContent>
        <Button
          onClick={() => {
            reset()
            void router.invalidate()
          }}
        >
          <RefreshCw data-icon='inline-start' />
          重试
        </Button>
      </EmptyContent>
    </Empty>
  )
}

export const Route = createRootRouteWithContext<RouterContext>()({
  component: () => (
    <>
      <SessionExpiredWatcher />
      <NavigationProgress />
      <Outlet />
      <Toaster richColors closeButton />
    </>
  ),
  notFoundComponent: NotFoundPage,
  errorComponent: RootError,
  pendingComponent: () => <FullPageLoader />,
})
