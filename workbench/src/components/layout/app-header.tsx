import { useEffect } from 'react'
import { useRouterState } from '@tanstack/react-router'
import { useWorkspace } from '@/app/workspace-context'
import { findPageByPath } from '@/config/pages'
import { WORKSPACE_META } from '@/lib/workspace'
import { AppLink } from '@/components/app-link'
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from '@/components/ui/breadcrumb'
import { Separator } from '@/components/ui/separator'
import { SidebarTrigger } from '@/components/ui/sidebar'
import { ThemeSwitch } from '@/components/theme-switch'

export function AppHeader() {
  const workspace = useWorkspace()
  const meta = WORKSPACE_META[workspace]
  const pathname = useRouterState({ select: (state) => state.location.pathname })
  const page = findPageByPath(pathname)
  const title = page?.title || meta.label

  useEffect(() => {
    document.title = title + ' · ' + meta.label
  }, [title, meta.label])

  return (
    <header className='flex h-16 shrink-0 items-center gap-2 px-4'>
      <SidebarTrigger className='-ml-1' variant='ghost' aria-label='展开或收起侧边栏' />
      <Separator orientation='vertical' className='mr-2 data-[orientation=vertical]:h-4' />
      <Breadcrumb className='min-w-0'>
        <BreadcrumbList className='flex-nowrap'>
          <BreadcrumbItem className='hidden md:block'>
            <BreadcrumbLink asChild>
              <AppLink href={meta.homePath}>{meta.label}</AppLink>
            </BreadcrumbLink>
          </BreadcrumbItem>
          <BreadcrumbSeparator className='hidden md:block' />
          <BreadcrumbItem className='min-w-0'>
            <BreadcrumbPage className='truncate'>{title}</BreadcrumbPage>
          </BreadcrumbItem>
        </BreadcrumbList>
      </Breadcrumb>
      <div className='ms-auto shrink-0'>
        <ThemeSwitch />
      </div>
    </header>
  )
}
