import { StrictMode } from 'react'
import ReactDOM from 'react-dom/client'
import { QueryClientProvider } from '@tanstack/react-query'
import { RouterProvider, createRouter } from '@tanstack/react-router'
import '@fontsource/dm-sans/400.css'
import '@fontsource/dm-sans/500.css'
import '@fontsource/dm-sans/600.css'
import '@fontsource/dm-sans/700.css'
import '@fontsource/jetbrains-mono/400.css'
import '@fontsource/jetbrains-mono/500.css'
import 'katex/dist/katex.min.css'
import './styles/index.css'
import { bootWorkbench } from '@/app/boot'
import { queryClient } from '@/app/query-client'
import { WorkspaceProvider } from '@/app/workspace-context'
import { ThemeProvider } from '@/context/theme-provider'
import { UnsupportedHost } from '@/components/unsupported-host'
import { FullPageLoader } from '@/components/feedback-states'
import { routeTree } from './routeTree.gen'

const container = document.getElementById('root')!
const boot = bootWorkbench()

if (boot.redirectUrl) {
  window.location.replace(boot.redirectUrl)
} else if (!boot.workspace) {
  ReactDOM.createRoot(container).render(
    <StrictMode>
      <ThemeProvider>
        <UnsupportedHost />
      </ThemeProvider>
    </StrictMode>
  )
} else {
  const workspace = boot.workspace
  const router = createRouter({
    routeTree,
    context: { queryClient, workspace },
    defaultPendingMs: 150,
    defaultPendingComponent: () => <FullPageLoader />,
  })

  ReactDOM.createRoot(container).render(
    <StrictMode>
      <QueryClientProvider client={queryClient}>
        <ThemeProvider>
          <WorkspaceProvider workspace={workspace}>
            <RouterProvider router={router} />
          </WorkspaceProvider>
        </ThemeProvider>
      </QueryClientProvider>
    </StrictMode>
  )
}
