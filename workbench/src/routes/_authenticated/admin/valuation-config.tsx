import { createFileRoute } from '@tanstack/react-router'
import { PageRoute } from '@/app/page-registry'

export const Route = createFileRoute('/_authenticated/admin/valuation-config')({
  component: () => <PageRoute pageId='ValuationConfigManage' />,
})
