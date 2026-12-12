import { Check, AlertTriangle, X } from 'lucide-react'
import { cn } from '@/lib/cn'
import type { ApplicationStatus } from '@/types/enums'

type StepState = 'complete' | 'current' | 'warning' | 'error' | 'upcoming' | 'skipped'

interface Step {
  label: string
  state: StepState
  caption?: string
}

/**
 * Maps the 7 statuses onto 5 visual stages. "Pending documents" is shown as a
 * warning on the operations stage, since the application loops back to it.
 */
function getSteps(status: ApplicationStatus): Step[] {
  const s = (label: string, state: StepState, caption?: string): Step => ({ label, state, caption })
  switch (status) {
    case 'SUBMITTED':
      return [s('Submitted', 'complete'), s('Operations review', 'current', 'Waiting to be picked up'), s('Credit review', 'upcoming'), s('Decision', 'upcoming'), s('Disbursement', 'upcoming')]
    case 'UNDER_OPS_REVIEW':
      return [s('Submitted', 'complete'), s('Operations review', 'current', 'Verifying documents'), s('Credit review', 'upcoming'), s('Decision', 'upcoming'), s('Disbursement', 'upcoming')]
    case 'PENDING_DOCUMENTS':
      return [s('Submitted', 'complete'), s('Operations review', 'warning', 'Documents requested'), s('Credit review', 'upcoming'), s('Decision', 'upcoming'), s('Disbursement', 'upcoming')]
    case 'UNDER_CREDIT_REVIEW':
      return [s('Submitted', 'complete'), s('Operations review', 'complete'), s('Credit review', 'current', 'Being evaluated'), s('Decision', 'upcoming'), s('Disbursement', 'upcoming')]
    case 'APPROVED':
      return [s('Submitted', 'complete'), s('Operations review', 'complete'), s('Credit review', 'complete'), s('Decision', 'complete', 'Approved'), s('Disbursement', 'current', 'Preparing hand-over')]
    case 'REJECTED':
      return [s('Submitted', 'complete'), s('Operations review', 'complete'), s('Credit review', 'complete'), s('Decision', 'error', 'Rejected'), s('Disbursement', 'skipped')]
    case 'READY_FOR_DISBURSEMENT':
      return [s('Submitted', 'complete'), s('Operations review', 'complete'), s('Credit review', 'complete'), s('Decision', 'complete', 'Approved'), s('Disbursement', 'complete', 'Handed over')]
  }
}

const circle: Record<StepState, string> = {
  complete: 'bg-brand-700 text-white',
  current: 'bg-white text-brand-700 ring-2 ring-brand-700',
  warning: 'bg-amber-500 text-white',
  error: 'bg-rose-600 text-white',
  upcoming: 'bg-white text-slate-400 ring-2 ring-slate-200',
  skipped: 'bg-slate-100 text-slate-300 ring-2 ring-slate-100',
}

const STATE_TEXT: Record<StepState, string> = {
  complete: 'completed',
  current: 'in progress',
  warning: 'needs attention',
  error: 'rejected',
  upcoming: 'not started',
  skipped: 'skipped',
}

export function WorkflowStepper({ status, className }: { status: ApplicationStatus; className?: string }) {
  const steps = getSteps(status)
  return (
    <ol className={cn('flex w-full items-start', className)} aria-label="Application progress">
      {steps.map((step, index) => {
        const isLast = index === steps.length - 1
        const lineDone = step.state === 'complete'
        return (
          <li key={step.label} className={cn('relative flex flex-1 flex-col items-center text-center', isLast && 'flex-none sm:flex-1')}>
            {!isLast && (
              <span
                className={cn('absolute top-4 left-1/2 h-0.5 w-full', lineDone ? 'bg-brand-700' : 'bg-slate-200')}
                aria-hidden="true"
              />
            )}
            <span
              className={cn('relative z-10 flex size-8 items-center justify-center rounded-full text-xs font-semibold', circle[step.state])}
              aria-hidden="true"
            >
              {step.state === 'complete' ? (
                <Check className="size-4" strokeWidth={3} />
              ) : step.state === 'warning' ? (
                <AlertTriangle className="size-4" />
              ) : step.state === 'error' ? (
                <X className="size-4" strokeWidth={3} />
              ) : (
                index + 1
              )}
            </span>
            <span
              className={cn(
                'mt-2 hidden px-1 text-xs font-medium sm:block',
                step.state === 'upcoming' || step.state === 'skipped' ? 'text-slate-400' : 'text-slate-900',
              )}
            >
              {step.label}
            </span>
            {step.caption && (
              <span
                className={cn(
                  'mt-0.5 hidden px-1 text-[11px] sm:block',
                  step.state === 'warning' ? 'text-amber-700' : step.state === 'error' ? 'text-rose-700' : 'text-slate-500',
                )}
              >
                {step.caption}
              </span>
            )}
            <span className="sr-only">
              {step.label}: {STATE_TEXT[step.state]}
              {step.caption ? ` (${step.caption})` : ''}
            </span>
          </li>
        )
      })}
    </ol>
  )
}
