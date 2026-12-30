import { useState } from 'react'
import { useNavigate } from '@tanstack/react-router'
import { ChevronsUpDown, LogOut } from 'lucide-react'
import { toast } from 'sonner'
import { useAuthStore } from '@/stores/auth-store'
import { getDisplayNameInitials } from '@/lib/utils'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuGroup, DropdownMenuItem,
  DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { SidebarMenu, SidebarMenuButton, SidebarMenuItem } from '@/components/ui/sidebar'

const ROLE_LABEL: Record<string, string> = {
  admin: '管理员',
  tutor: '导师',
  recruiter: '招聘者',
}

export function UserMenu() {
  const navigate = useNavigate()
  const profile = useAuthStore((state) => state.profile)
  const logout = useAuthStore((state) => state.logout)
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [pending, setPending] = useState(false)
  if (!profile) return null
  const name = profile.name || profile.username || profile.account || '当前用户'
  const subtitle = profile.account || profile.email || profile.phone || ''
  const role = ROLE_LABEL[profile.role] ?? profile.role

  async function handleLogout() {
    setPending(true)
    try {
      await logout()
      toast.success('已退出登录')
      setConfirmOpen(false)
      navigate({ href: '/login', replace: true })
    } finally {
      setPending(false)
    }
  }

  return (
    <>
      <SidebarMenu>
        <SidebarMenuItem>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <SidebarMenuButton size='lg' className='data-[state=open]:bg-sidebar-accent data-[state=open]:text-sidebar-accent-foreground'>
                <Avatar className='size-8 rounded-lg'>
                  <AvatarImage src={profile.avatar_url || undefined} alt={name} />
                  <AvatarFallback className='rounded-lg'>{getDisplayNameInitials(name)}</AvatarFallback>
                </Avatar>
                <div className='grid flex-1 text-start text-sm leading-tight'>
                  <span className='truncate font-semibold'>{name}</span>
                  <span className='truncate text-xs text-muted-foreground'>{role}{subtitle ? ' · ' + subtitle : ''}</span>
                </div>
                <ChevronsUpDown className='ms-auto size-4' />
              </SidebarMenuButton>
            </DropdownMenuTrigger>
            <DropdownMenuContent className='w-(--radix-dropdown-menu-trigger-width) min-w-56 rounded-lg' side='right' align='end' sideOffset={4}>
              <DropdownMenuLabel className='p-0 font-normal'>
                <div className='flex items-center gap-2 px-1 py-1.5 text-start text-sm'>
                  <Avatar className='size-8 rounded-lg'>
                    <AvatarImage src={profile.avatar_url || undefined} alt={name} />
                    <AvatarFallback className='rounded-lg'>{getDisplayNameInitials(name)}</AvatarFallback>
                  </Avatar>
                  <div className='grid flex-1 text-start text-sm leading-tight'>
                    <span className='truncate font-semibold'>{name}</span>
                    <span className='truncate text-xs text-muted-foreground'>{role}</span>
                  </div>
                </div>
              </DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuGroup>
                <DropdownMenuItem variant='destructive' onSelect={() => setConfirmOpen(true)}>
                  <LogOut /> 退出登录
                </DropdownMenuItem>
              </DropdownMenuGroup>
            </DropdownMenuContent>
          </DropdownMenu>
        </SidebarMenuItem>
      </SidebarMenu>
      <ConfirmDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title='退出登录'
        desc='退出后需要重新输入账号密码才能进入工作台。'
        confirmText='退出登录'
        cancelBtnText='取消'
        destructive
        isLoading={pending}
        handleConfirm={() => { void handleLogout() }}
      />
    </>
  )
}
