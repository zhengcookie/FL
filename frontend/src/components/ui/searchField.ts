import { cva } from 'class-variance-authority'

/** 搜索框与侧栏搜索入口共用的视觉配方；改高度/边框/圆角只改这里。 */
export const searchFieldVariants = cva(
  'flex min-w-0 items-center gap-2 rounded-ctl border border-line bg-panel text-ink transition-colors duration-[var(--duration-tap)] ease-[var(--ease-default)] focus-within:border-ui-500 focus-within:ring-2 focus-within:ring-ui-500/20',
  {
    variants: {
      size: {
        compact: 'h-9 px-2.5',
        default: 'h-11 px-3',
        large: 'h-12 px-4'
      },
      tone: {
        standalone: '',
        trigger: 'cursor-pointer justify-start text-left text-ink-2 hover:border-ui-300 hover:text-ink'
      }
    },
    defaultVariants: { size: 'default', tone: 'standalone' }
  }
)
