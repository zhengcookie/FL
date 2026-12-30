import { Wrench } from 'lucide-react'
import { useRouterState } from '@tanstack/react-router'
import { useAuthStore } from '@/stores/auth-store'
import { useWorkspace } from '@/app/workspace-context'
import { findPageByPath, navGroupsFor, navOwnerOf } from '@/config/pages'
import { WORKSPACE_META } from '@/lib/workspace'
import { AppLink } from '@/components/app-link'
import {
  Sidebar, SidebarContent, SidebarFooter, SidebarGroup, SidebarGroupLabel,
  SidebarHeader, SidebarMenu, SidebarMenuButton, SidebarMenuItem, SidebarRail, useSidebar,
} from '@/components/ui/sidebar'
import { UserMenu } from './user-menu'

export function AppSidebar() {
  const workspace = useWorkspace()
  const meta = WORKSPACE_META[workspace]
  const profile = useAuthStore((state) => state.profile)
  const capabilities = useAuthStore((state) => state.capabilities)
  const pathname = useRouterState({ select: (state) => state.location.pathname })
  const { setOpenMobile } = useSidebar()
  const groups = navGroupsFor(workspace, profile?.role ?? '', capabilities)
  const activePageId = navOwnerOf(findPageByPath(pathname))?.id

  return (
    <Sidebar collapsible='icon' variant='floating'>
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton size='lg' asChild>
              <AppLink href={meta.homePath} onClick={() => setOpenMobile(false)}>
                <span className='grid size-8 shrink-0 place-items-center rounded-lg bg-sidebar-primary text-sidebar-primary-foreground'>
                  <Wrench className='size-4' />
                </span>
                <div className='grid flex-1 text-start text-sm leading-tight'>
                  <span className='truncate font-semibold'>叉车培训</span>
                  <span className='truncate text-xs text-muted-foreground'>{meta.label}</span>
                </div>
              </AppLink>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>
      <SidebarContent>
        {groups.map((group) => (
          <SidebarGroup key={group.title || 'main'}>
            {group.title && <SidebarGroupLabel>{group.title}</SidebarGroupLabel>}
            <SidebarMenu>
              {group.pages.map((page) => {
                const Icon = page.nav?.icon
                return (
                  <SidebarMenuItem key={page.id}>
                    <SidebarMenuButton asChild isActive={activePageId === page.id} tooltip={page.title}>
                      <AppLink href={page.path} onClick={() => setOpenMobile(false)}>
                        {Icon && <Icon />}
                        <span>{page.title}</span>
                      </AppLink>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                )
              })}
            </SidebarMenu>
          </SidebarGroup>
        ))}
      </SidebarContent>
      <SidebarFooter>
        <UserMenu />
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  )
}
