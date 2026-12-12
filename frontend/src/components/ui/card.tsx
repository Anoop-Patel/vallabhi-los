import type { ComponentProps, ReactNode } from 'react'
import { cn } from '@/lib/cn'

export function Card({ className, ...props }: ComponentProps<'section'>) {
  return <section className={cn('rounded-2xl border border-slate-200/80 bg-white shadow-card', className)} {...props} />
}

export function CardHeader({
  title,
  description,
  actions,
  icon,
  eyebrow,
  className,
}: {
  title: ReactNode
  description?: ReactNode
  actions?: ReactNode
  /** Usually an <IconTile/>. */
  icon?: ReactNode
  eyebrow?: ReactNode
  className?: string
}) {
  return (
    <header className={cn('flex items-start justify-between gap-4 border-b border-slate-100 px-5 py-4 sm:px-6', className)}>
      <div className="flex min-w-0 items-center gap-3">
        {icon}
        <div className="min-w-0">
          {eyebrow && <p className="mb-0.5 text-[11px] font-semibold tracking-[0.08em] text-brand-700 uppercase">{eyebrow}</p>}
          <h2 className="text-[15px] font-semibold text-slate-900">{title}</h2>
          {description && <p className="mt-0.5 text-[13px] text-slate-500">{description}</p>}
        </div>
      </div>
      {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
    </header>
  )
}

export function CardBody({ className, ...props }: ComponentProps<'div'>) {
  return <div className={cn('px-5 py-5 sm:px-6', className)} {...props} />
}

/** Small uppercase heading used inside cards and side panels ("LATEST RUNS"). */
export function SectionLabel({ children, action, className }: { children: ReactNode; action?: ReactNode; className?: string }) {
  return (
    <div className={cn('flex items-center justify-between gap-3', className)}>
      <h3 className="text-[11px] font-semibold tracking-[0.08em] text-slate-500 uppercase">{children}</h3>
      {action}
    </div>
  )
}

/** Label/value grid for read-only details. */
export function DescriptionList({ items, columns = 2 }: { items: Array<{ label: string; value: ReactNode; wide?: boolean }>; columns?: 1 | 2 | 3 }) {
  return (
    <dl className={cn('grid gap-x-6 gap-y-5', columns === 2 && 'sm:grid-cols-2', columns === 3 && 'sm:grid-cols-2 lg:grid-cols-3')}>
      {items.map((item) => (
        <div key={item.label} className={cn('min-w-0', item.wide && 'sm:col-span-full')}>
          <dt className="text-[11px] font-semibold tracking-[0.06em] text-slate-400 uppercase">{item.label}</dt>
          <dd className="mt-1 text-sm break-words text-slate-900">{item.value ?? '—'}</dd>
        </div>
      ))}
    </dl>
  )
}
