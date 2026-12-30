import { describe, expect, it } from 'vitest'
import { renderPublishMarkdown, renderSafeMarkdown } from './markdown'

describe('markdown rendering', () => {
  it('renders markdown tables and katex in the publish renderer', () => {
    const html = renderPublishMarkdown('| a | b |\n| --- | --- |\n| 1 | 2 |\n\n$E=mc^2$')
    expect(html).toContain('<table>')
    expect(html).toContain('katex')
  })

  it('escapes raw HTML in user-generated content', () => {
    const html = renderSafeMarkdown('<script>alert(1)</script>\n\n**hi**')
    expect(html).not.toContain('<script')
    expect(html).toContain('&lt;script&gt;')
    expect(html).toContain('<strong>hi</strong>')
  })

  it('can turn links into plain text for governance previews', () => {
    const html = renderSafeMarkdown('[点击](https://example.com)', true)
    expect(html).not.toContain('<a ')
    expect(html).toContain('点击')
  })
})
