import type { RecruitContactPlain } from '@/api/recruit'
import { resolveFileUrl } from '@/utils/fileUrl'

function extractCertImages(certifications: Record<string, unknown>[] | null): string[] {
  if (!certifications) return []
  const images: string[] = []
  for (const cert of certifications) {
    const urls = cert.image_urls
    if (Array.isArray(urls)) {
      for (const url of urls) {
        if (typeof url === 'string' && url) images.push(url)
      }
    }
  }
  return images
}

export function ContactDetails({
  contact,
  title,
  fileLabel = 'PDF',
  linkLabel = '查看 PDF',
  showMedia = false,
}: {
  contact: RecruitContactPlain
  title: string
  fileLabel?: string
  linkLabel?: string
  showMedia?: boolean
}) {
  const photos = showMedia ? (contact.photos ?? []).filter(Boolean) : []
  const certImages = showMedia ? extractCertImages(contact.resume_certifications) : []

  return (
    <div className='rounded-lg border bg-card p-3 text-sm'>
      <div className='mb-2 text-xs font-semibold text-muted-foreground'>{title}</div>
      <div className='space-y-1'>
        <div>
          <span className='text-muted-foreground'>姓名：</span>
          {contact.real_name}
        </div>
        <div>
          <span className='text-muted-foreground'>电话：</span>
          {contact.contact_phone}
        </div>
        <div>
          <span className='text-muted-foreground'>微信：</span>
          {contact.wechat}
        </div>
        {contact.resume_file_url && (
          <div>
            <span className='text-muted-foreground'>{fileLabel}：</span>
            <a
              href={resolveFileUrl(contact.resume_file_url)}
              target='_blank'
              rel='noreferrer'
              className='text-primary hover:underline'
            >
              {linkLabel}
            </a>
          </div>
        )}
        {photos.length > 0 && (
          <div className='pt-1'>
            <span className='text-muted-foreground'>工作照：</span>
            <div className='mt-1 flex flex-wrap gap-2'>
              {photos.map((photo, index) => (
                <img
                  key={`${photo}-${index}`}
                  src={resolveFileUrl(photo)}
                  alt='工作照'
                  className='h-16 w-16 rounded-md border object-cover'
                />
              ))}
            </div>
          </div>
        )}
        {certImages.length > 0 && (
          <div className='pt-1'>
            <span className='text-muted-foreground'>证书原图：</span>
            <div className='mt-1 flex flex-wrap gap-2'>
              {certImages.map((image, index) => (
                <img
                  key={`${image}-${index}`}
                  src={resolveFileUrl(image)}
                  alt='证书原图'
                  className='h-16 w-16 rounded-md border object-cover'
                />
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
