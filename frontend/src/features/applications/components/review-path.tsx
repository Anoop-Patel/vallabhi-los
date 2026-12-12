import { Check, CircleDashed, FileSearch, Gavel, Inbox, Landmark, Scale, X, type LucideIcon } from 'lucide-react'
import { PersonChip } from '@/components/ui/avatar'
import { cn } from '@/lib/cn'
import { formatDateTime, formatRelative } from '@/lib/format'
import type { TimelineAction } from '@/types/enums'
import type { ApplicationDetail, TimelineEntry } from '@/types/models'

type StageState = 'done' | 'current' | 'waiting' | 'upcoming' | 'failed' | 'skipped'

interface Stage {
  title: string
  description: string
  icon: LucideIcon
  state: StageState
  owner?: string
  ownerMeta?: string
  at?: string
  note?: string | null
}

const STATE_PILL: Record<StageState, { label: string; className: string }> = {
  done: { label: 'Completed', className: 'bg-emerald-50 text-emerald-700 ring-emerald-200' },
  current: { label: 'In progress', className: 'bg-sky-50 text-sky-700 ring-sky-200' },
  waiting: { label: 'Waiting on customer', className: 'bg-amber-50 text-amber-800 ring-amber-200' },
  upcoming: { label: 'Not started', className: 'bg-slate-50 text-slate-500 ring-slate-200' },
  failed: { label: 'Rejected', className: 'bg-rose-50 text-rose-700 ring-rose-200' },
  skipped: { label: 'Not applicable', className: 'bg-slate-50 text-slate-400 ring-slate-200' },
}

const last = (timeline: TimelineEntry[], action: TimelineAction) => [...timeline].reverse().find((t) => t.action === action)

/** Derives the five review stages from status + audit trail. Purely presentational. */
function buildStages(app: ApplicationDetail): Stage[] {
  const { status, timeline } = app
  const submit = last(timeline, 'SUBMIT')
  const start = last(timeline, 'START_OPS_REVIEW')
  const request = last(timeline, 'REQUEST_DOCUMENTS')
  const forward = last(timeline, 'FORWARD_TO_CREDIT')
  const decision = last(timeline, 'APPROVE') ?? last(timeline, 'REJECT')
  const handover = last(timeline, 'MARK_READY_FOR_DISBURSEMENT')
  const pastOps = ['UNDER_CREDIT_REVIEW', 'APPROVED', 'REJECTED', 'READY_FOR_DISBURSEMENT'].includes(status)
  const rejected = status === 'REJECTED'

  return [
    {
      title: 'Application submitted',
      description: 'Applicant details, loan request and KYC documents received.',
      icon: Inbox,
      state: 'done',
      owner: submit?.actor.name ?? app.applicant.fullName,
      ownerMeta: 'Customer',
      at: submit?.createdAt ?? app.createdAt,
    },
    {
      title: 'Operations review',
      description: 'KYC verification and document checks by the operations team.',
      icon: FileSearch,
      state: pastOps ? 'done' : status === 'PENDING_DOCUMENTS' ? 'waiting' : status === 'UNDER_OPS_REVIEW' || status === 'SUBMITTED' ? 'current' : 'upcoming',
      owner: app.assignedOps?.name,
      ownerMeta: 'Operations',
      at: forward?.createdAt ?? start?.createdAt,
      note: status === 'PENDING_DOCUMENTS' ? request?.remarks : forward?.remarks,
    },
    {
      title: 'Credit review',
      description: 'Bureau check, affordability and policy assessment.',
      icon: Scale,
      state: decision ? 'done' : status === 'UNDER_CREDIT_REVIEW' ? 'current' : 'upcoming',
      owner: app.assignedCredit?.name ?? (status === 'UNDER_CREDIT_REVIEW' ? 'Credit team' : undefined),
      ownerMeta: 'Credit',
      at: forward?.createdAt,
    },
    {
      title: 'Credit decision',
      description: 'Sanctioned terms or reasons for rejection are recorded.',
      icon: Gavel,
      state: rejected ? 'failed' : decision ? 'done' : 'upcoming',
      owner: decision?.actor.name,
      ownerMeta: 'Credit',
      at: decision?.createdAt,
      note: decision?.remarks,
    },
    {
      title: 'Ready for disbursement',
      description: 'Approved loan handed over to the disbursement team.',
      icon: Landmark,
      state: rejected ? 'skipped' : handover ? 'done' : status === 'APPROVED' ? 'current' : 'upcoming',
      owner: handover?.actor.name,
      ownerMeta: 'Credit',
      at: handover?.createdAt,
    },
  ]
}

export function ReviewPath({ application }: { application: ApplicationDetail }) {
  const stages = buildStages(application)
  return (
    <ol className="relative space-y-3">
      {stages.map((stage, i) => {
        const pill = STATE_PILL[stage.state]
        const isLast = i === stages.length - 1
        return (
          <li key={stage.title} className="relative flex animate-rise gap-4" style={{ animationDelay: `${i * 80}ms` }}>
            {!isLast && (
              <span
                className={cn('absolute top-10 bottom-[-0.75rem] left-[17px] w-0.5 rounded-full', stage.state === 'done' ? 'bg-brand-500' : 'bg-slate-200')}
                aria-hidden="true"
              />
            )}
            <StageMarker state={stage.state} index={i + 1} />
            <div
              className={cn(
                'min-w-0 flex-1 rounded-2xl border p-4 transition-colors',
                stage.state === 'current' || stage.state === 'waiting' ? 'border-brand-200 bg-brand-50/40 shadow-sm' : 'border-slate-200/80 bg-white',
                (stage.state === 'upcoming' || stage.state === 'skipped') && 'bg-slate-50/50',
              )}
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="flex min-w-0 items-center gap-2.5">
                  <stage.icon className={cn('size-4 shrink-0', stage.state === 'upcoming' || stage.state === 'skipped' ? 'text-slate-400' : 'text-slate-700')} aria-hidden="true" />
                  <p className={cn('text-sm font-semibold', stage.state === 'upcoming' || stage.state === 'skipped' ? 'text-slate-500' : 'text-slate-900')}>{stage.title}</p>
                </div>
                <span className={cn('rounded-full px-2.5 py-0.5 text-[11px] font-semibold ring-1 ring-inset', pill.className)}>{pill.label}</span>
              </div>
              <p className="mt-1 text-[13px] text-slate-500">{stage.description}</p>
              {(stage.owner || stage.at) && (
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  {stage.owner && <PersonChip name={stage.owner} meta={stage.ownerMeta} />}
                  {stage.at && (
                    <time dateTime={stage.at} title={formatDateTime(stage.at)} className="text-xs text-slate-400">
                      {formatRelative(stage.at)}
                    </time>
                  )}
                </div>
              )}
              {stage.note && <blockquote className="mt-3 rounded-xl border-l-2 border-slate-300 bg-white/70 px-3 py-2 text-[13px] text-slate-700">{stage.note}</blockquote>}
            </div>
          </li>
        )
      })}
    </ol>
  )
}

function StageMarker({ state, index }: { state: StageState; index: number }) {
  const base = 'relative z-10 flex size-9 shrink-0 items-center justify-center rounded-full text-sm font-semibold ring-4 ring-white'
  if (state === 'done')
    return (
      <span className={cn(base, 'bg-brand-600 text-white')}>
        <Check className="size-4" strokeWidth={3} aria-label="Completed" />
      </span>
    )
  if (state === 'failed')
    return (
      <span className={cn(base, 'bg-rose-600 text-white')}>
        <X className="size-4" strokeWidth={3} aria-label="Rejected" />
      </span>
    )
  if (state === 'skipped')
    return (
      <span className={cn(base, 'bg-slate-100 text-slate-400')}>
        <CircleDashed className="size-4" aria-label="Not applicable" />
      </span>
    )
  return (
    <span
      className={cn(
        base,
        state === 'current' || state === 'waiting' ? 'bg-white text-brand-700 ring-brand-100 outline-2 outline-brand-500' : 'bg-slate-100 text-slate-500',
      )}
    >
      {index}
    </span>
  )
}
