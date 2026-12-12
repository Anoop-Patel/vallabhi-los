import type { LucideIcon } from 'lucide-react'
import { cn } from '@/lib/cn'

export interface SegmentOption<T extends string> {
  value: T
  label: string
  icon?: LucideIcon
  count?: number
}

/**
 * Pill segmented control.
 * - "white": active segment is a raised white pill (List / Chart).
 * - "solid": active segment is filled brand green (3M / 6M / 1Y).
 */
export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  variant = 'white',
  size = 'md',
  label,
  className,
}: {
  options: SegmentOption<T>[]
  value: T
  onChange: (value: T) => void
  variant?: 'white' | 'solid'
  size?: 'sm' | 'md'
  label: string
  className?: string
}) {
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className={cn('inline-flex items-center gap-0.5 rounded-full p-1', variant === 'white' ? 'bg-slate-100/90 ring-1 ring-inset ring-slate-200/60' : 'bg-white ring-1 ring-inset ring-slate-200', className)}
    >
      {options.map((option) => {
        const active = option.value === value
        return (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => onChange(option.value)}
            className={cn(
              'inline-flex items-center gap-1.5 rounded-full font-medium transition-all focus-visible:outline-2 focus-visible:outline-brand-600',
              size === 'md' ? 'h-8 px-3.5 text-[13px]' : 'h-7 px-3 text-xs',
              active
                ? variant === 'white'
                  ? 'bg-white text-slate-900 shadow-sm ring-1 ring-slate-200/80'
                  : 'bg-brand-700 text-white shadow-sm'
                : 'text-slate-500 hover:text-slate-800',
            )}
          >
            {option.icon && <option.icon className="size-3.5" aria-hidden="true" />}
            {option.label}
            {option.count !== undefined && (
              <span className={cn('tabular rounded-full px-1.5 text-[11px]', active ? (variant === 'white' ? 'bg-slate-900 text-white' : 'bg-white/20') : 'bg-slate-200/80 text-slate-600')}>
                {option.count}
              </span>
            )}
          </button>
        )
      })}
    </div>
  )
}
