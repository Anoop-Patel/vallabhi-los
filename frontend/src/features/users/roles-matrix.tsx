import { Check, Info, Minus, ShieldCheck, UsersRound } from 'lucide-react'
import { Card, CardHeader } from '@/components/ui/card'
import { IconTile } from '@/components/ui/icon-tile'
import { ROLE_LABEL } from '@/constants/display'
import { cn } from '@/lib/cn'
import { ROLES, type Role } from '@/types/enums'
import type { useTeamDirectory } from './api'
import { DEPARTMENT_ORDER, ROLE_ACCENT, PERMISSION_MATRIX, ROLE_META, type Access } from './role-meta'

function AccessCell({ access }: { access: Access }) {
  if (access === true)
    return (
      <span className="inline-flex size-7 items-center justify-center rounded-full bg-brand-600 text-white" title="Allowed">
        <Check className="size-4" strokeWidth={3} aria-hidden="true" />
        <span className="sr-only">Allowed</span>
      </span>
    )
  if (access === false)
    return (
      <span className="inline-flex size-7 items-center justify-center rounded-full bg-slate-100 text-slate-300" title="Not allowed">
        <Minus className="size-4" aria-hidden="true" />
        <span className="sr-only">Not allowed</span>
      </span>
    )
  return <span className="inline-flex rounded-full bg-amber-50 px-2.5 py-1 text-[11px] font-semibold whitespace-nowrap text-amber-800 ring-1 ring-inset ring-amber-200">{access}</span>
}

function capabilityCounts(role: Role) {
  let full = 0
  let limited = 0
  let total = 0
  for (const g of PERMISSION_MATRIX)
    for (const row of g.rows) {
      total++
      const a = row.access[role]
      if (a === true) full++
      else if (a !== false) limited++
    }
  return { full, limited, total }
}

function RoleCard({ role, people }: { role: Role; people: number | undefined }) {
  const meta = ROLE_META[role]
  const accent = ROLE_ACCENT[role]
  const Icon = meta.icon
  const { full, limited, total } = capabilityCounts(role)
  return (
    <div className="lift group relative flex flex-col overflow-hidden rounded-2xl border border-slate-200/80 bg-white p-4 shadow-card">
      <span className={cn('pointer-events-none absolute -top-12 -right-12 size-32 rounded-full opacity-70 blur-2xl', accent.glow)} aria-hidden="true" />
      <div className="relative flex items-center gap-3">
        <span className={cn('flex size-10 shrink-0 items-center justify-center rounded-xl bg-linear-to-br text-white shadow-sm transition-transform duration-300 group-hover:-rotate-6', accent.tile)}>
          <Icon className="size-5" aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold text-slate-900">{ROLE_LABEL[role]}</p>
          <p className="text-xs text-slate-500">{meta.department}</p>
        </div>
        <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700 tabular-nums">
          <UsersRound className="size-3.5" aria-hidden="true" />
          {people ?? '–'}
          <span className="sr-only">people</span>
        </span>
      </div>
      <p className="relative mt-3 line-clamp-2 min-h-10 text-[13px] text-slate-500">{meta.summary}</p>
      <div className="relative mt-auto pt-4">
        <div className="flex items-baseline justify-between text-xs">
          <span className="font-medium text-slate-600">Capabilities</span>
          <span className="text-slate-500 tabular-nums">
            <span className="font-semibold text-slate-900">{full + limited}</span> of {total}
            {limited > 0 && <span className="text-amber-700"> · {limited} limited</span>}
          </span>
        </div>
        <div className="mt-2 flex gap-0.5" aria-hidden="true">
          {Array.from({ length: total }, (_, i) => (
            <span
              key={i}
              className={cn('animate-grow-x h-1.5 flex-1 origin-left rounded-full', i < full ? 'bg-brand-600' : i < full + limited ? 'bg-amber-400' : 'bg-slate-100')}
              style={{ animationDelay: `${i * 25}ms` }}
            />
          ))}
        </div>
      </div>
    </div>
  )
}

/** Read-only: permissions are fixed per role and enforced by the API, not toggled here. */
export function RolesMatrix({ directory }: { directory: ReturnType<typeof useTeamDirectory> }) {
  const peopleFor = (role: Role) =>
    directory.isPending ? undefined : role === 'CUSTOMER' ? directory.customers.total : directory.staff[role].length
  return (
    <div className="space-y-5">
      <div className="stagger grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {DEPARTMENT_ORDER.map((role) => (
          <RoleCard key={role} role={role} people={peopleFor(role)} />
        ))}
      </div>

      <Card>
        <CardHeader
          eyebrow="Permission matrix"
          title="What each role can do"
          description="Fixed per role and enforced by the API on every request"
          icon={<IconTile icon={ShieldCheck} tone="dark" />}
        />
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] text-sm">
            <caption className="sr-only">Permissions by role</caption>
            <thead>
              <tr className="border-y border-slate-100 bg-slate-50/80">
                <th scope="col" className="px-5 py-3 text-left text-[11px] font-semibold tracking-[0.06em] text-slate-500 uppercase">
                  Capability
                </th>
                {ROLES.map((role) => (
                  <th key={role} scope="col" className="px-4 py-3 text-center text-[11px] font-semibold tracking-[0.06em] text-slate-500 uppercase">
                    {ROLE_LABEL[role]}
                  </th>
                ))}
              </tr>
            </thead>
            {PERMISSION_MATRIX.map((group) => (
              <tbody key={group.group} className="divide-y divide-slate-100">
                <tr>
                  <th colSpan={5} scope="colgroup" className="bg-white px-5 pt-5 pb-2 text-left text-xs font-semibold text-brand-800">
                    {group.group}
                  </th>
                </tr>
                {group.rows.map((row) => (
                  <tr key={row.capability} className="hover:bg-slate-50/60">
                    <th scope="row" className="px-5 py-3 text-left font-medium text-slate-700">
                      {row.capability}
                    </th>
                    {ROLES.map((role) => (
                      <td key={role} className="px-4 py-3 text-center">
                        <AccessCell access={row.access[role]} />
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            ))}
          </table>
        </div>
        <p className="flex items-start gap-2 border-t border-slate-100 px-5 py-4 text-xs text-slate-500">
          <Info className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
          “Assigned” means only the operations executive who started the review. “Own only” means the customer’s own applications. To change what someone can do, change their role.
        </p>
      </Card>
    </div>
  )
}
