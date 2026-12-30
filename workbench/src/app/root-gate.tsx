import { useState } from 'react'
import { useRouter } from '@tanstack/react-router'
import { useAuthStore } from '@/stores/auth-store'
import { FullPageError, FullPageLoader } from '@/components/feedback-states'

export function RootGate() {
  const router = useRouter()
  const status = useAuthStore((state) => state.status)
  const authError = useAuthStore((state) => state.authError)
  const capabilityStatus = useAuthStore((state) => state.capabilityStatus)
  const capabilityError = useAuthStore((state) => state.capabilityError)
  const retryBootstrap = useAuthStore((state) => state.retryBootstrap)
  const loadCapabilities = useAuthStore((state) => state.loadCapabilities)
  const [retrying, setRetrying] = useState(false)

  if (status === 'error') {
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
  if (status === 'authenticated' && capabilityStatus === 'error') {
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
  return <FullPageLoader label='正在进入工作台…' />
}
