import { Fragment, type CSSProperties } from 'react'
import { Link } from 'react-router'
import { ArrowRight, Ban, CheckCircle2, ChevronRight, FileSearch, FileWarning, Inbox, Landmark, Scale, type LucideIcon } from 'lucide-react'
import { Skeleton } from '@/components/ui/spinner'
import { cn } from '@/lib/cn'
import { useCountUp } from '@/lib/use-count-up'
import type { ApplicationStatus } from '@/types/enums'
import type { DashboardSummary } from '@/types/models'

interface Stage {
  status: ApplicationStatus
  label: string
  short: string
  icon: LucideIcon
  /** CSS colour for ring, connector and dot. */
  color: string
  /** Tailwind classes for the icon disc. */
  disc: string
}

/** The journey in order. Rejected is an exit, shown on its own lane. */
const FLOW: Stage[] = [
  { status: 'SUBMITTED', label: 'Submitted', short: 'New', icon: Inbox, color: 'var(--color-slate-500)', disc: 'bg-slate-100 text-slate-700' },
  { status: 'UNDER_OPS_REVIEW', label: 'Ops review', short: 'Verifying', icon: FileSearch, color: 'var(--color-sky-500)', disc: 'bg-sky-50 text-sky-700' },
  { status: 'PENDING_DOCUMENTS', label: 'Pending docs', short: 'With customer', icon: FileWarning, color: 'var(--color-amber-500)', disc: 'bg-amber-50 text-amber-700' },
  { status: 'UNDER_CREDIT_REVIEW', label: 'Credit review', short: 'Assessing', icon: Scale, color: 'var(--color-violet-500)', disc: 'bg-violet-50 text-violet-700' },
  { status: 'APPROVED', label: 'Approved', short: 'To hand over', icon: CheckCircle2, color: 'var(--color-emerald-500)', disc: 'bg-emerald-50 text-emerald-700' },
  { status: 'READY_FOR_DISBURSEMENT', label: 'Disbursed', short: 'Handed over', icon: Landmark, color: 'var(--color-brand-600)', disc: 'bg-brand-50 text-brand-700' },
]
const EXIT: Stage = { status: 'REJECTED', label: 'Rejected', short: 'Exited', icon: Ban, color: 'var(--color-rose-500)', disc: 'bg-rose-50 text-rose-700' }

/**
 * Where every application is right now, drawn as a flow. The header chips carry the
 * five figures the brief asks for; each node and chip links to the filtered list.
 */
export function PipelineOverview({ summary, className }: { summary: DashboardSummary | undefined; className?: string }) {
  if (!summary) return <Skeleton className={cn('h-72 rounded-3xl', className)} />
  const s = summary
  const total = Math.max(s.total, 1)

  const chips = [
    { label: 'Pending review', value: s.pendingReview, to: '/applications?tab=review', dot: 'bg-sky-500' },
    { label: 'Awaiting docs', value: s.awaitingDocuments, to: '/applications?tab=docs', dot: 'bg-amber-500' },
    { label: 'Approved', value: s.approved, to: '/applications?status=APPROVED,READY_FOR_DISBURSEMENT', dot: 'bg-emerald-500' },
    { label: 'Rejected', value: s.rejected, to: '/applications?tab=rejected', dot: 'bg-rose-500' },
  ]

  return (
    <section aria-labelledby="pipeline-heading" className={cn('relative flex flex-col overflow-hidden rounded-3xl border border-slate-200/80 bg-white shadow-card', className)}>
      <div className="pointer-events-none absolute -top-24 right-10 size-64 rounded-full bg-brand-100/50 blur-3xl" aria-hidden="true" />

      {/* Header */}
      <div className="relative flex flex-col gap-4 p-5 sm:p-6 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <p className="text-[11px] font-semibold tracking-[0.08em] text-brand-700 uppercase">Pipeline overview</p>
          <h2 id="pipeline-heading" className="mt-1 flex items-baseline gap-2">
            <Count value={s.total} className="text-[32px] leading-none font-semibold tracking-tight text-slate-900" />
            <span className="text-sm font-medium text-slate-500">total applications</span>
          </h2>
        </div>
        <ul className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {chips.map((c) => (
            <li key={c.label}>
              <Link
                to={c.to}
                className="group flex items-center justify-between gap-3 rounded-2xl bg-slate-50 px-3 py-2 ring-1 ring-slate-200/70 transition hover:bg-white hover:shadow-sm hover:ring-slate-300"
              >
                <span className="flex min-w-0 items-center gap-2">
                  <span className={cn('size-2 shrink-0 rounded-full', c.dot)} aria-hidden="true" />
                  <span className="truncate text-xs font-medium text-slate-600">{c.label}</span>
                </span>
                <Count value={c.value} className="text-sm font-semibold text-slate-900" />
              </Link>
            </li>
          ))}
        </ul>
      </div>

      {/* Flow: horizontal on md+, vertical timeline below */}
      <div className="relative flex-1 border-t border-slate-100 bg-linear-to-b from-slate-50/60 to-white px-4 py-6 sm:px-6">
        <ol className="hidden items-start md:flex" aria-label="Applications by stage">
          {FLOW.map((stage, i) => (
            <Fragment key={stage.status}>
              <li className="flex min-w-0 flex-1 animate-rise flex-col items-center" style={{ animationDelay: `${i * 80}ms` }}>
                <Node stage={stage} count={s.byStatus[stage.status]} total={total} />
              </li>
              {i < FLOW.length - 1 && (
                <li aria-hidden="true" className="mt-[30px] flex w-6 shrink-0 items-center lg:w-10">
                  <span className="flow-line h-0.5 flex-1 rounded-full" style={{ '--flow-color': FLOW[i + 1]!.color } as CSSProperties} />
                  <ChevronRight className="-ml-1 size-3.5 shrink-0" style={{ color: FLOW[i + 1]!.color }} />
                </li>
              )}
            </Fragment>
          ))}
          <li aria-hidden="true" className="mx-2 h-24 w-px shrink-0 self-center bg-linear-to-b from-transparent via-slate-200 to-transparent lg:mx-4" />
          <li className="flex min-w-0 flex-1 animate-rise flex-col items-center" style={{ animationDelay: `${FLOW.length * 80}ms` }}>
            <Node stage={EXIT} count={s.byStatus.REJECTED} total={total} exit />
          </li>
        </ol>

        <ol className="space-y-1 md:hidden" aria-label="Applications by stage">
          {[...FLOW, EXIT].map((stage, i, all) => (
            <li key={stage.status} className="relative animate-rise" style={{ animationDelay: `${i * 60}ms` }}>
              {i < all.length - 1 && (
                <span className="flow-line-y absolute top-12 bottom-[-6px] left-[27px] w-0.5" style={{ '--flow-color': all[i + 1]!.color } as CSSProperties} aria-hidden="true" />
              )}
              <Link to={`/applications?status=${stage.status}`} className="flex items-center gap-3 rounded-2xl p-1.5 transition hover:bg-slate-50">
                <Ring stage={stage} count={s.byStatus[stage.status]} total={total} size={44} />
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-semibold text-slate-900">{stage.label}</span>
                  <span className="block text-xs text-slate-500">{stage.short}</span>
                </span>
                <Count value={s.byStatus[stage.status]} className="text-lg font-semibold text-slate-900" />
                <ChevronRight className="size-4 text-slate-300" aria-hidden="true" />
              </Link>
            </li>
          ))}
        </ol>
      </div>

      <div className="relative flex items-center justify-between border-t border-slate-100 px-5 py-3 text-xs text-slate-500 sm:px-6">
        <span>
          <span className="tabular font-semibold text-slate-800">{s.total - s.byStatus.REJECTED - s.byStatus.READY_FOR_DISBURSEMENT}</span> open ·{' '}
          <span className="tabular font-semibold text-slate-800">{s.byStatus.REJECTED + s.byStatus.READY_FOR_DISBURSEMENT}</span> closed
        </span>
        <Link to="/applications" className="inline-flex items-center gap-1 font-semibold text-brand-700 hover:text-brand-800">
          Open full list <ArrowRight className="size-3.5" aria-hidden="true" />
        </Link>
      </div>
    </section>
  )
}

function Node({ stage, count, total, exit }: { stage: Stage; count: number; total: number; exit?: boolean }) {
  const share = Math.round((count / total) * 100)
  return (
    <Link
      to={`/applications?status=${stage.status}`}
      className="group flex w-full flex-col items-center rounded-2xl px-1 pb-2 text-center transition focus-visible:outline-2 focus-visible:outline-brand-600"
      aria-label={`${stage.label}: ${count} applications, ${share}% of total`}
    >
      <span className="transition-transform duration-300 group-hover:-translate-y-1 group-hover:scale-105">
        <Ring stage={stage} count={count} total={total} size={60} />
      </span>
      <Count value={count} className="mt-3 text-2xl leading-none font-semibold tracking-tight text-slate-900" />
      <span className={cn('mt-1.5 truncate text-[13px] font-semibold', exit ? 'text-rose-700' : 'text-slate-800')}>{stage.label}</span>
      <span className="mt-0.5 truncate text-[11px] text-slate-400 group-hover:text-slate-600">{stage.short}</span>
      <span className="tabular mt-2 rounded-full bg-white px-2 py-0.5 text-[10px] font-semibold text-slate-500 ring-1 ring-slate-200">{share}%</span>
    </Link>
  )
}

/** Icon disc wrapped in a ring whose arc is the stage's share of all applications. */
function Ring({ stage, count, total, size }: { stage: Stage; count: number; total: number; size: number }) {
  const stroke = 4
  const r = (size - stroke) / 2
  const share = count / total
  const Icon = stage.icon
  return (
    <span className="relative flex shrink-0 items-center justify-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="absolute inset-0 -rotate-90" aria-hidden="true">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--color-slate-100)" strokeWidth={stroke} />
        {count > 0 && (
          <circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            fill="none"
            stroke={stage.color}
            strokeWidth={stroke}
            strokeLinecap="round"
            pathLength={1}
            strokeDasharray={`${Math.max(share, 0.03)} 1`}
            className="ring-in"
          />
        )}
      </svg>
      <span className={cn('flex items-center justify-center rounded-full shadow-sm ring-4 ring-white', stage.disc)} style={{ width: size - 16, height: size - 16 }}>
        <Icon className={size > 50 ? 'size-5' : 'size-4'} aria-hidden="true" />
      </span>
    </span>
  )
}

function Count({ value, className }: { value: number; className?: string }) {
  const n = useCountUp(value) ?? 0
  return <span className={cn('tabular', className)}>{Math.round(n).toLocaleString('en-IN')}</span>
}
