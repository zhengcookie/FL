import { useEffect, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Loader2, RefreshCw } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { fetchResumePdfBlob, recruitKeys } from './api'

/** 在线简历 PDF：带登录态拉取 blob，再以 object URL 内嵌；更换/卸载时释放 object URL。 */
export function OnlineResumePdf({
  studentUserId,
  errorText = '简历加载失败',
}: {
  studentUserId: number | string
  errorText?: string
}) {
  const query = useQuery({
    queryKey: recruitKeys.resumePdf(studentUserId),
    queryFn: ({ signal }) => fetchResumePdfBlob(studentUserId, signal),
    staleTime: 60_000,
  })
  const [srcUrl, setSrcUrl] = useState('')

  useEffect(() => {
    if (!query.data) {
      setSrcUrl('')
      return
    }
    const objectUrl = URL.createObjectURL(query.data)
    setSrcUrl(objectUrl)
    return () => {
      URL.revokeObjectURL(objectUrl)
    }
  }, [query.data])

  if (query.isPending) {
    return (
      <div className='flex h-[420px] flex-col items-center justify-center gap-3 rounded-lg border bg-muted/40 text-sm text-muted-foreground'>
        <Loader2 className='size-5 animate-spin' />
        <span>简历加载中…</span>
      </div>
    )
  }

  if (query.isError) {
    return (
      <div className='rounded-lg border bg-card p-6 text-center'>
        <div className='text-sm text-muted-foreground'>{errorText || '简历加载失败'}</div>
        <Button
          className='mt-3'
          size='sm'
          variant='outline'
          onClick={() => void query.refetch()}
          disabled={query.isFetching}
        >
          {query.isFetching ? <Loader2 className='animate-spin' /> : <RefreshCw />}
          重试
        </Button>
      </div>
    )
  }

  if (!srcUrl) {
    return (
      <div className='flex h-[420px] flex-col items-center justify-center gap-3 rounded-lg border bg-muted/40 text-sm text-muted-foreground'>
        <Loader2 className='size-5 animate-spin' />
        <span>简历加载中…</span>
      </div>
    )
  }

  return (
    <iframe
      src={srcUrl}
      className='h-[420px] w-full rounded-lg border bg-white'
      title='在线简历'
    />
  )
}
