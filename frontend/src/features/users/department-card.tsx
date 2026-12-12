import { cn } from '@/lib/cn'
import { useCountUp } from '@/lib/use-count-up'
import { Avatar } from '@/components/ui/avatar'
import { ROLE_LABEL } from '@/constants/display'
import type { Role } from '@/types/enums'
import type { User } from '@/types/models'
import { ROLE_ACCENT, ROLE_META } from './role-meta'


/**
 * Department summary: who is in it (avatar stack), how many are active (ring),
 * and a status line that only speaks up when something needs attention.
 */
export function DepartmentCard({
  role,
  members,
  total,
  active,
  selected,
  onClick,
}: {
  role: Role
  /** Staff members to show as avatars; customers are counted, not listed. */
  members: User[]
  total: number
  active: number
  selected?: boolean
  onClick?: () => void
}) {
  const meta = ROLE_META[role]
  const a = ROLE_ACCENT[role]
  const Icon = meta.icon
  const pct = total ? active / total : 0
  const shown = useCountUp(active) ?? 0
  const inactive = total - active
  const size = 52
  const r = (size - 5) / 2

  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={selected}
      className={cn(
        'lift group relative flex w-full flex-col overflow-hidden rounded-2xl border bg-white p-4 text-left shadow-card focus-visible:outline-2 focus-visible:outline-brand-600',
        selected ? 'border-brand-300 ring-2 ring-brand-100' : 'border-slate-200/80',
      )}
    >
      <span className={cn('pointer-events-none absolute -top-12 -right-12 size-32 rounded-full blur-2xl transition-opacity duration-300 group-hover:opacity-100', a.glow, 'opacity-70')} aria-hidden="true" />

      <span className="relative flex items-center gap-3">
        <span className={cn('flex size-10 shrink-0 items-center justify-center rounded-xl bg-linear-to-br text-white shadow-sm transition-transform duration-300 group-hover:-rotate-6', a.tile)}>
          <Icon className="size-5" aria-hidden="true" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[15px] font-semibold text-slate-900">{meta.department}</span>
          <span className="block truncate text-xs text-slate-500">{role === 'CUSTOMER' ? 'Self-registered' : ROLE_LABEL[role]}</span>
        </span>

        {/* Active ring */}
        <span className="relative shrink-0" style={{ width: size, height: size }} title={`${active} of ${total} active`}>
          <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90" aria-hidden="true">
            <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--color-slate-100)" strokeWidth={5} />
            {pct > 0 && (
              <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={a.ring} strokeWidth={5} strokeLinecap="round" pathLength={1} strokeDasharray={`${pct} 1`} className="ring-in" />
            )}
          </svg>
          <span className="tabular absolute inset-0 flex items-center justify-center text-[11px] font-semibold text-slate-700">{Math.round(pct * 100)}%</span>
        </span>
      </span>

      <span className="relative mt-4 flex items-end justify-between gap-3">
        <span>
          <span className="tabular block text-2xl leading-none font-semibold tracking-tight text-slate-900">
            {Math.round(shown).toLocaleString('en-IN')}
            <span className="ml-1 text-sm font-medium text-slate-400">/ {total}</span>
          </span>
          <span className="mt-1 block text-xs text-slate-500">active</span>
        </span>

        {members.length > 0 ? (
          <span className="flex -space-x-2" aria-label={members.map((m) => m.name).join(', ')}>
            {members.slice(0, 4).map((m) => (
              <Avatar key={m.id} name={m.name} size="sm" muted={!m.isActive} className="transition-transform duration-200 group-hover:translate-y-[-2px]" />
            ))}
            {members.length > 4 && (
              <span className="tabular flex size-7 items-center justify-center rounded-full bg-slate-100 text-[10px] font-semibold text-slate-600 ring-2 ring-white">+{members.length - 4}</span>
            )}
          </span>
        ) : null}
      </span>

      <span className="relative mt-3 flex items-center gap-1.5 border-t border-slate-100 pt-3 text-xs">
        <span className={cn('size-1.5 rounded-full', total === 0 || active === 0 ? 'bg-rose-500' : inactive > 0 ? 'bg-amber-500' : 'bg-emerald-500')} aria-hidden="true" />
        <span className={cn('font-medium', total === 0 || active === 0 ? 'text-rose-700' : inactive > 0 ? 'text-amber-700' : 'text-emerald-700')}>
          {total === 0 || active === 0 ? 'No active members' : inactive > 0 ? `${inactive} inactive account${inactive > 1 ? 's' : ''}` : 'Everyone active'}
        </span>
      </span>
    </button>
  )
}
