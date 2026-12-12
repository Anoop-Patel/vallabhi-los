import type { LucideIcon } from 'lucide-react'
import { cn } from '@/lib/cn'

export interface TabItem<T extends string> {
  value: T
  label: string
  icon?: LucideIcon
  count?: number
}

/** Panel tabs inside a card ("Review path 2 · Runs 4 · Applies to 1"). */
export function Tabs<T extends string>({ items, value, onChange, label }: { items: TabItem<T>[]; value: T; onChange: (value: T) => void; label: string }) {
  return (
    <div role="tablist" aria-label={label} className="inline-flex max-w-full items-center gap-1 overflow-x-auto rounded-2xl bg-slate-50 p-1 ring-1 ring-inset ring-slate-200/70">
      {items.map((item) => {
        const active = item.value === value
        return (
          <button
            key={item.value}
            role="tab"
            type="button"
            aria-selected={active}
            onClick={() => onChange(item.value)}
            className={cn(
              'inline-flex h-9 shrink-0 items-center gap-2 rounded-xl px-3.5 text-[13px] font-medium transition-all focus-visible:outline-2 focus-visible:outline-brand-600',
              active ? 'bg-white text-slate-900 shadow-sm ring-1 ring-slate-200/80' : 'text-slate-500 hover:text-slate-800',
            )}
          >
            {item.icon && <item.icon className="size-4" aria-hidden="true" />}
            {item.label}
            {item.count !== undefined && (
              <span className={cn('tabular min-w-5 rounded-full px-1.5 py-px text-[11px] font-semibold', active ? 'bg-slate-900 text-white' : 'bg-slate-200 text-slate-600')}>
                {item.count}
              </span>
            )}
          </button>
        )
      })}
    </div>
  )
}

export interface FilterTab<T extends string> {
  value: T
  label: string
  count?: number
  /** "alert" renders the solid red style used for items needing action. */
  emphasis?: 'alert'
}

/** Status filter tabs above a table ("All 132 · Final · In Progress · Action 2"). */
export function FilterTabs<T extends string>({ items, value, onChange, label }: { items: FilterTab<T>[]; value: T; onChange: (value: T) => void; label: string }) {
  return (
    <div role="tablist" aria-label={label} className="flex max-w-full items-center gap-1.5 overflow-x-auto">
      {items.map((item) => {
        const active = item.value === value
        const alert = item.emphasis === 'alert' && (item.count ?? 0) > 0
        return (
          <button
            key={item.value}
            role="tab"
            type="button"
            aria-selected={active}
            onClick={() => onChange(item.value)}
            className={cn(
              'inline-flex h-9 shrink-0 items-center gap-2 rounded-xl px-3.5 text-[13px] font-medium transition-all focus-visible:outline-2 focus-visible:outline-brand-600',
              alert
                ? active
                  ? 'bg-rose-600 text-white shadow-sm ring-2 ring-rose-200'
                  : 'bg-rose-600 text-white shadow-sm hover:bg-rose-700'
                : active
                  ? 'bg-brand-50 text-brand-800 ring-1 ring-inset ring-brand-300'
                  : 'text-slate-500 hover:bg-slate-100 hover:text-slate-800',
            )}
          >
            {item.label}
            {item.count !== undefined && (
              <span
                className={cn(
                  'tabular rounded-full px-1.5 text-[11px] font-semibold',
                  alert ? 'bg-white text-rose-700' : active ? 'text-brand-700' : 'text-slate-400',
                )}
              >
                {item.count}
              </span>
            )}
          </button>
        )
      })}
    </div>
  )
}
