import type { QueryClient } from '@tanstack/react-query'
import type { Workspace } from '@/lib/workspace'

export interface RouterContext {
  queryClient: QueryClient
  workspace: Workspace
}
