import { useMemo } from 'react'
import { cn } from '@/lib/utils'
import { renderPublishMarkdown, renderSafeMarkdown } from '@/lib/markdown'

export function MarkdownContent({
  content,
  variant = 'publish',
  subset = 'chapter',
  plainLinks = false,
  className,
}: {
  content: string | null | undefined
  variant?: 'publish' | 'safe'
  subset?: 'chapter' | 'featured'
  plainLinks?: boolean
  className?: string
}) {
  const html = useMemo(() => {
    if (!content) return ''
    return variant === 'safe' ? renderSafeMarkdown(content, plainLinks) : renderPublishMarkdown(content, subset)
  }, [content, variant, subset, plainLinks])
  if (!html) return <p className='text-sm text-muted-foreground'>暂无内容</p>
  return <div className={cn('markdown-body', className)} dangerouslySetInnerHTML={{ __html: html }} />
}
