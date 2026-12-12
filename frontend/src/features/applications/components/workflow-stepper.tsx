import { AlertTriangle, Check, FileSearch, Gavel, Inbox, Landmark, Scale, X, type LucideIcon } from 'lucide-react'
import { cn } from '@/lib/cn'
import type { ApplicationStatus } from '@/types/enums'

type StepState = 'complete' | 'current' | 'warning' | 'error' | 'upcoming' | 'skipped'

interface Step {
  label: string
  icon: LucideIcon
  state: StepState
  caption: string
}

const LABELS: Array<[string, LucideIcon]> = [
  ['Submitted', Inbox],
  ['Operations review', FileSearch],
  ['Credit review', Scale],
  ['Decision', Gavel],
  ['Disbursement', Landmark],
]

/**
 * Maps the 7 statuses onto 5 visual stages. "Pending documents" is shown as a
 * warning on the operations stage, since the application loops back to it.
 */
function getSteps(status: ApplicationStatus): Step[] {
  const plan: Record<ApplicationStatus, Array<[StepState, string]>> = {
    SUBMITTED: [['complete', 'Received'], ['current', 'Waiting to be picked up'], ['upcoming', 'Not started'], ['upcoming', 'Not started'], ['upcoming', 'Not started']],
    UNDER_OPS_REVIEW: [['complete', 'Received'], ['current', 'Verifying documents'], ['upcoming', 'Not started'], ['upcoming', 'Not started'], ['upcoming', 'Not started']],
    PENDING_DOCUMENTS: [['complete', 'Received'], ['warning', 'Documents requested'], ['upcoming', 'Not started'], ['upcoming', 'Not started'], ['upcoming', 'Not started']],
    UNDER_CREDIT_REVIEW: [['complete', 'Received'], ['complete', 'Verified'], ['current', 'Being evaluated'], ['upcoming', 'Not started'], ['upcoming', 'Not started']],
    APPROVED: [['complete', 'Received'], ['complete', 'Verified'], ['complete', 'Assessed'], ['complete', 'Approved'], ['current', 'Preparing hand-over']],
    REJECTED: [['complete', 'Received'], ['complete', 'Verified'], ['complete', 'Assessed'], ['error', 'Rejected'], ['skipped', 'Not applicable']],
    READY_FOR_DISBURSEMENT: [['complete', 'Received'], ['complete', 'Verified'], ['complete', 'Assessed'], ['complete', 'Approved'], ['complete', 'Handed over']],
  }
  return plan[status].map(([state, caption], i) => ({ label: LABELS[i]![0], icon: LABELS[i]![1], state, caption }))
}

/** Progress segment above each step. */
const SEGMENT: Record<StepState, string> = {
  complete: 'bg-linear-to-r from-brand-500 to-brand-600',
  current: 'bg-brand-400 stripes',
  warning: 'bg-amber-400 stripes',
  error: 'bg-rose-500',
  upcoming: 'bg-slate-100',
  skipped: 'bg-slate-100',
}

const ICON: Record<StepState, string> = {
  complete: 'bg-brand-600 text-white',
  current: 'bg-white text-brand-700 shadow-sm ring-1 ring-brand-200',
  warning: 'bg-amber-500 text-white',
  error: 'bg-rose-600 text-white',
  upcoming: 'bg-slate-100 text-slate-400',
  skipped: 'bg-slate-50 text-slate-300',
}

const CARD: Record<StepState, string> = {
  complete: 'hover:bg-slate-50',
  current: 'bg-brand-50/80 ring-1 ring-brand-200',
  warning: 'bg-amber-50/80 ring-1 ring-amber-200',
  error: 'bg-rose-50/70 ring-1 ring-rose-200',
  upcoming: '',
  skipped: '',
}

const CAPTION: Record<StepState, string> = {
  complete: 'text-emerald-700',
  current: 'text-brand-800',
  warning: 'text-amber-800',
  error: 'text-rose-700',
  upcoming: 'text-slate-400',
  skipped: 'text-slate-400',
}

const STATE_TEXT: Record<StepState, string> = {
  complete: 'completed',
  current: 'in progress',
  warning: 'needs attention',
  error: 'rejected',
  upcoming: 'not started',
  skipped: 'skipped',
}

/**
 * Segmented progress: one bar segment per stage (the active one has moving stripes),
 * and the active stage is lifted into a tinted card. Colour is never the only signal:
 * every stage has an icon and a text caption.
 */
export function WorkflowStepper({ status, className }: { status: ApplicationStatus; className?: string }) {
  const steps = getSteps(status)
  const done = steps.filter((s) => s.state === 'complete').length
  const activeIndex = steps.findIndex((s) => s.state === 'current' || s.state === 'warning' || s.state === 'error')
  const active = steps[activeIndex === -1 ? steps.length - 1 : activeIndex]!

  return (
    <div className={cn('w-full', className)}>
      <div className="mb-3 flex items-center justify-between text-xs">
        <span className="font-semibold tracking-[0.06em] text-slate-500 uppercase">Progress</span>
        <span className="tabular font-medium text-slate-500">
          <span className="font-semibold text-slate-900">{done}</span> of {steps.length} stages complete
        </span>
      </div>

      {/* Segments */}
      <div className="grid grid-cols-5 gap-1.5" aria-hidden="true">
        {steps.map((step, i) => (
          <span key={step.label} className="h-2 overflow-hidden rounded-full bg-slate-100">
            <span className={cn('block h-full origin-left animate-grow-x rounded-full', SEGMENT[step.state])} style={{ animationDelay: `${i * 110}ms` }} />
          </span>
        ))}
      </div>

      {/* Stages */}
      <ol className="mt-3 grid grid-cols-5 gap-1.5" aria-label="Application progress">
        {steps.map((step, index) => {
          const Icon = step.state === 'complete' ? Check : step.state === 'warning' ? AlertTriangle : step.state === 'error' ? X : step.icon
          const isActive = index === activeIndex
          return (
            <li
              key={step.label}
              aria-current={isActive ? 'step' : undefined}
              className={cn('flex min-w-0 animate-rise items-center gap-3 rounded-2xl p-2 transition-colors sm:p-3', CARD[step.state])}
              style={{ animationDelay: `${index * 80}ms` }}
            >
              <span className={cn('relative flex size-9 shrink-0 items-center justify-center rounded-xl', ICON[step.state])} aria-hidden="true">
                {(step.state === 'current' || step.state === 'warning') && (
                  <span className={cn('absolute inset-0 animate-ping rounded-xl opacity-30', step.state === 'warning' ? 'bg-amber-400' : 'bg-brand-400')} />
                )}
                <Icon className="relative size-[18px]" strokeWidth={step.state === 'complete' || step.state === 'error' ? 3 : 2} />
              </span>
              <span className="hidden min-w-0 lg:block">
                <span className={cn('block truncate text-[13px] font-semibold', step.state === 'upcoming' || step.state === 'skipped' ? 'text-slate-400' : 'text-slate-900')}>
                  {step.label}
                </span>
                <span className={cn('block truncate text-xs font-medium', CAPTION[step.state])}>{step.caption}</span>
              </span>
              <span className="sr-only">
                {step.label}: {STATE_TEXT[step.state]} ({step.caption})
              </span>
            </li>
          )
        })}
      </ol>

      {/* Below lg the columns are icon-only, so spell out the stage that matters. */}
      <p className="mt-3 flex items-center gap-2 text-sm lg:hidden" aria-hidden="true">
        <span className="font-semibold text-slate-900">{active.label}</span>
        <span className="text-slate-300">·</span>
        <span className={cn('font-medium', CAPTION[active.state])}>{active.caption}</span>
      </p>
    </div>
  )
}
