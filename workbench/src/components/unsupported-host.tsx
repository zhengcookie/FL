import { Globe } from 'lucide-react'
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@/components/ui/empty'

export function UnsupportedHost() {
  return (
    <div className='flex min-h-svh items-center justify-center p-6'>
      <Empty className='w-full max-w-md'>
        <EmptyHeader>
          <EmptyMedia variant='icon'>
            <Globe />
          </EmptyMedia>
          <EmptyTitle>请从工作台子域名访问</EmptyTitle>
          <EmptyDescription>使用 admin / mentor / recruit 子域名，不要使用 IP 或主域名直接访问。</EmptyDescription>
        </EmptyHeader>
      </Empty>
    </div>
  )
}
