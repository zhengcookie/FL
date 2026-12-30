import { Marked } from 'marked'
import { markedHighlight } from 'marked-highlight'
import hljs from 'highlight.js'
import markedKatex from 'marked-katex-extension'
import DOMPurify from 'dompurify'

const BASE_OPTIONS = { breaks: true, gfm: true }

function highlightCode(code: string, lang: string): string {
  if (lang && hljs.getLanguage(lang)) return hljs.highlight(code, { language: lang }).value
  return hljs.highlightAuto(code).value
}

const chapterMarked = new Marked(
  markedHighlight({ langPrefix: 'hljs language-', highlight: highlightCode }),
  markedKatex({ trust: false, throwOnError: false }),
  BASE_OPTIONS
)

const featuredMarked = new Marked(markedHighlight({ langPrefix: 'hljs language-', highlight: highlightCode }), BASE_OPTIONS)

/** 发布端渲染：与学员端使用同一 marked + KaTeX + highlight.js 配置。 */
export function renderPublishMarkdown(source: string, subset: 'chapter' | 'featured' = 'chapter'): string {
  if (!source) return ''
  const renderer = subset === 'featured' ? featuredMarked : chapterMarked
  return renderer.parse(source) as string
}

const safeMarked = new Marked({
  ...BASE_OPTIONS,
  renderer: {
    html(token) {
      const escaped = token.text.replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char] ?? char))
      return token.block ? '<p>' + escaped.trimEnd() + '</p>' : escaped
    },
  },
})

/** 用户生成内容的安全渲染：原始 HTML 按文本处理，输出再经 DOMPurify 清洗。 */
export function renderSafeMarkdown(source: string, plainLinks = false): string {
  if (!source) return ''
  const raw = safeMarked.parse(source) as string
  const clean = DOMPurify.sanitize(raw, {
    FORBID_TAGS: ['script', 'iframe', 'object', 'embed', 'form', 'input', 'button', 'textarea', 'select', 'style', 'link', 'meta'],
    FORBID_ATTR: ['style', 'srcset'],
  })
  if (!plainLinks || typeof DOMParser === 'undefined') return clean
  const doc = new DOMParser().parseFromString(clean, 'text/html')
  doc.querySelectorAll('a').forEach((anchor) => anchor.replaceWith(...Array.from(anchor.childNodes)))
  return doc.body.innerHTML
}
