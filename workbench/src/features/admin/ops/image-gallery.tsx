import { useState } from 'react'
import { resolveFileUrl } from '@/utils/fileUrl'
import { cn } from '@/lib/utils'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'

/** 论坛/反馈图片缩略图与预览（所有地址经 resolveFileUrl）。 */
export function ImageGallery({ images, className }: { images?: string[] | null; className?: string }) {
  const [active, setActive] = useState<string | null>(null)
  const list = (images ?? []).filter(Boolean)
  if (list.length === 0) return null

  return (
    <>
      <div className={cn('flex flex-wrap gap-2', className)}>
        {list.map((url, index) => (
          <button
            key={`${url}-${index}`}
            type='button'
            aria-label={`查看图片 ${index + 1}`}
            className='size-16 overflow-hidden rounded-md border bg-muted transition hover:opacity-80'
            onClick={() => setActive(url)}
          >
            <img src={resolveFileUrl(url)} alt={`图片 ${index + 1}`} className='size-full object-cover' loading='lazy' />
          </button>
        ))}
      </div>
      <Dialog open={active !== null} onOpenChange={(open) => { if (!open) setActive(null) }}>
        <DialogContent className='sm:max-w-3xl'>
          <DialogHeader>
            <DialogTitle>图片预览</DialogTitle>
          </DialogHeader>
          {active && (
            <img src={resolveFileUrl(active)} alt='图片预览' className='max-h-[70vh] w-full rounded-md object-contain' />
          )}
        </DialogContent>
      </Dialog>
    </>
  )
}
