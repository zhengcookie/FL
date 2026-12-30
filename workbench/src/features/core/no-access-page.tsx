import { useState } from 'react'
import { useNavigate, useRouter } from '@tanstack/react-router'
import { ShieldAlert } from 'lucide-react'
import { toast } from 'sonner'
import { useWorkspace } from '@/app/workspace-context'
import { resolveLandingPath } from '@/config/pages'
import { useAuthStore } from '@/stores/auth-store'
import { Button } from '@/components/ui/button'
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@/components/ui/empty'
import { Spinner } from '@/components/ui/spinner'

const COPY = {
  admin: {
    title: '当前账号还没有管理权限',
    description: '请联系超级管理员分配权限。',
  },
  tutor: {
    title: '当前账号还没有讲师权限',
    description: '请联系管理员分配讲师权限。',
  },
  recruit: {
    title: '当前账号还没有招聘权限',
    description: '请联系管理员确认账号权限。',
  },
} as const

export function NoAccessPage() {
  const workspace = useWorkspace()
  const copy = COPY[workspace]
  const name = useAuthStore((state) => state.profile?.name || state.profile?.username || state.profile?.account)
  const loadCapabilities = useAuthStore((state) => state.loadCapabilities)
  const logout = useAuthStore((state) => state.logout)
  const router = useRouter()
  const navigate = useNavigate()
  const [retrying, setRetrying] = useState(false)
  const [loggingOut, setLoggingOut] = useState(false)

  async function retry() {
    setRetrying(true)
    try {
      await loadCapabilities()
      const state = useAuthStore.getState()
      const landing = resolveLandingPath(workspace, state.profile?.role ?? '', state.capabilities)
      if (landing !== window.location.pathname) {
        await router.invalidate()
        navigate({ href: landing, replace: true })
      } else {
        toast.info('当前账号仍没有可访问的能力')
      }
    } finally {
      setRetrying(false)
    }
  }

  async function signOut() {
    setLoggingOut(true)
    try {
      await logout()
      navigate({ href: '/login', replace: true })
    } finally {
      setLoggingOut(false)
    }
  }

  return (
    <div className='mx-auto flex max-w-xl flex-col gap-4'>
      <Empty className='w-full'>
        <EmptyHeader>
          <EmptyMedia variant='icon'>
            <ShieldAlert />
          </EmptyMedia>
          <EmptyTitle>{copy.title}</EmptyTitle>
          <EmptyDescription>{copy.description}</EmptyDescription>
        </EmptyHeader>
        <EmptyContent>
          {name && <p className='text-sm text-muted-foreground'>当前账号：{name}</p>}
          <div className='flex flex-wrap justify-center gap-2'>
            <Button onClick={() => void retry()} disabled={retrying}>
              {retrying && <Spinner aria-hidden='true' />}
              {retrying ? '刷新中…' : '刷新权限'}
            </Button>
            <Button variant='outline' onClick={() => void signOut()} disabled={loggingOut}>
              {loggingOut && <Spinner aria-hidden='true' />}
              {loggingOut ? '退出中…' : '退出登录'}
            </Button>
          </div>
        </EmptyContent>
      </Empty>
    </div>
  )
}
