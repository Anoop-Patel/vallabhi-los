import type { ReactNode } from 'react'
import type { LucideIcon } from 'lucide-react'
import { TONE_CLASSES, type Tone } from '@/constants/display'
import { cn } from '@/lib/cn'

/** Status is never conveyed by colour alone: every badge has an icon or dot plus text. */
export function Badge({
  tone = 'neutral',
  icon: Icon,
  children,
  className,
  size = 'md',
  dot = true,
}: {
  tone?: Tone
  icon?: LucideIcon
  children: ReactNode
  className?: string
  size?: 'sm' | 'md'
  dot?: boolean
}) {
  const classes = TONE_CLASSES[tone]
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full font-medium whitespace-nowrap ring-1 ring-inset',
        size === 'md' ? 'px-2.5 py-1 text-xs' : 'px-2 py-0.5 text-[11px]',
        classes.badge,
        className,
      )}
    >
      {Icon ? (
        <Icon className={size === 'md' ? 'size-3.5' : 'size-3'} aria-hidden="true" />
      ) : (
        dot && <span className={cn('size-1.5 rounded-full', classes.dot)} aria-hidden="true" />
      )}
      {children}
    </span>
  )
}

/** Neutral outlined chip, e.g. dates in tables ("03 Nov 2026"). */
export function Chip({ children, className, icon }: { children: ReactNode; className?: string; icon?: ReactNode }) {
  return (
    <span className={cn('inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-2.5 py-1 text-xs whitespace-nowrap text-slate-700', className)}>
      {icon}
      {children}
    </span>
  )
}

export function Kbd({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <kbd className={cn('inline-flex h-5 min-w-5 items-center justify-center rounded-md border border-slate-200 bg-white px-1.5 font-mono text-[10px] font-medium text-slate-500 shadow-[0_1px_0_var(--color-slate-200)]', className)}>
      {children}
    </kbd>
  )
}
