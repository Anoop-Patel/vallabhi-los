import type { ReactNode } from 'react'
import type { LucideIcon } from 'lucide-react'
import { TONE_CLASSES, type Tone } from '@/constants/display'
import { cn } from '@/lib/cn'

/** Status is never conveyed by colour alone: every badge has an icon or dot plus a text label. */
export function Badge({
  tone = 'neutral',
  icon: Icon,
  children,
  className,
  size = 'md',
}: {
  tone?: Tone
  icon?: LucideIcon
  children: ReactNode
  className?: string
  size?: 'sm' | 'md'
}) {
  const classes = TONE_CLASSES[tone]
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full font-medium whitespace-nowrap ring-1 ring-inset',
        size === 'md' ? 'px-2.5 py-0.5 text-xs' : 'px-2 py-px text-[11px]',
        classes.badge,
        className,
      )}
    >
      {Icon ? <Icon className="size-3.5" aria-hidden="true" /> : <span className={cn('size-1.5 rounded-full', classes.dot)} aria-hidden="true" />}
      {children}
    </span>
  )
}
