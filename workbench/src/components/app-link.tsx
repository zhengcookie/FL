import { forwardRef } from 'react'
import { useNavigate } from '@tanstack/react-router'

type AppLinkProps = React.AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }

/** 站内 SPA 链接；绝对 URL 和带修饰键的点击保留浏览器默认行为。 */
export const AppLink = forwardRef<HTMLAnchorElement, AppLinkProps>(function AppLink(
  { href, onClick, children, ...rest },
  ref
) {
  const navigate = useNavigate()
  const internal = href.startsWith('/') && !href.startsWith('//')
  return (
    <a
      ref={ref}
      href={href}
      onClick={(event) => {
        onClick?.(event)
        if (event.defaultPrevented || !internal) return
        if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return
        event.preventDefault()
        navigate({ href })
      }}
      {...rest}
    >
      {children}
    </a>
  )
})
