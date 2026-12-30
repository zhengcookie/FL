import { useState } from 'react'
import { Outlet, useRouter } from '@tanstack/react-router'
import { useAuthStore } from '@/stores/auth-store'
import { FullPageError, FullPageLoader } from '@/components/feedback-states'
import { SkipToMain } from '@/components/skip-to-main'
import { SidebarInset, SidebarProvider } from '@/components/ui/sidebar'
import { AppHeader } from './app-header'
import { AppSidebar } from './app-sidebar'

export function AuthenticatedLayout() {
  const router = useRouter()
  const status = useAuthStore((state) => state.status)
  const authError = useAuthStore((state) => state.authError)
  const capabilityStatus = useAuthStore((state) => state.capabilityStatus)
  const capabilityError = useAuthStore((state) => state.capabilityError)
  const profile = useAuthStore((state) => state.profile)
  const retryBootstrap = useAuthStore((state) => state.retryBootstrap)
  const loadCapabilities = useAuthStore((state) => state.loadCapabilities)
  const [retrying, setRetrying] = useState(false)

  if (status === 'idle' || status === 'loading' || status === 'unauthenticated') {
    return <FullPageLoader />
  }
  if (status === 'error' || !profile) {
    return (
      <FullPageError
        title='无法加载会话'
        description={authError || '请检查网络后重试。'}
        retrying={retrying}
        onRetry={() => {
          setRetrying(true)
          void retryBootstrap().finally(() => {
            setRetrying(false)
            void router.invalidate()
          })
        }}
      />
    )
  }
  if (capabilityStatus === 'error') {
    return (
      <FullPageError
        title='权限加载失败'
        description={capabilityError || '未能读取当前账号权限，请稍后重试。'}
        retrying={retrying}
        onRetry={() => {
          setRetrying(true)
          void loadCapabilities().finally(() => {
            setRetrying(false)
            void router.invalidate()
          })
        }}
      />
    )
  }
  if (capabilityStatus === 'idle' || capabilityStatus === 'loading') {
    return <FullPageLoader label='正在读取权限…' />
  }

  return (
    <SidebarProvider>
      <SkipToMain />
      <AppSidebar />
      <SidebarInset className='min-w-0'>
        <AppHeader />
        <main id='content' className='flex-1 px-4 pt-0 pb-4 md:px-6 md:pb-6'>
          <Outlet />
        </main>
      </SidebarInset>
    </SidebarProvider>
  )
}
