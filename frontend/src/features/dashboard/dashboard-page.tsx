import { Link } from 'react-router'
import { ArrowRight, Ban, CheckCircle2, FilePlus2, FileWarning, Files, Hourglass, ListChecks, type LucideIcon } from 'lucide-react'
import { ButtonLink } from '@/components/ui/button'
import { Card, CardBody, CardHeader } from '@/components/ui/card'
import { EmptyState, ErrorState } from '@/components/ui/feedback'
import { PageHeader } from '@/components/ui/page-header'
import { Skeleton } from '@/components/ui/spinner'
import { ROLE_LABEL, STATUS_META } from '@/constants/display'
import { useCurrentUser } from '@/features/auth/use-auth'
import { StatusBadge } from '@/features/applications/components/status-badge'
import { WorkflowStepper } from '@/features/applications/components/workflow-stepper'
import { useApplications } from '@/features/applications/queries'
import { cn } from '@/lib/cn'
import { formatINR, formatRelative } from '@/lib/format'
import type { ApplicationListQuery } from '@/types/api'
import { APPLICATION_STATUSES, type ApplicationStatus, type Role } from '@/types/enums'
import type { DashboardSummary } from '@/types/models'
import { useDashboardSummary } from './api'

function greeting() {
  const hour = new Date().getHours()
  return hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening'
}

export function DashboardPage() {
  const user = useCurrentUser()
  const firstName = user.name.split(' ')[0]

  return (
    <div className="animate-fade-in">
      <PageHeader
        title={`${greeting()}, ${firstName}`}
        description={user.role === 'CUSTOMER' ? 'Here is where your loan applications stand.' : `${ROLE_LABEL[user.role]} overview`}
        actions={
          user.role === 'CUSTOMER' && (
            <ButtonLink to="/applications/new" leftIcon={<FilePlus2 className="size-4" />}>
              Apply for a loan
            </ButtonLink>
          )
        }
      />
      {user.role === 'CUSTOMER' ? <CustomerDashboard /> : <StaffDashboard role={user.role} />}
    </div>
  )
}

/* ------------------------------ Staff ------------------------------ */

interface Tile {
  label: string
  value: (s: DashboardSummary) => number
  icon: LucideIcon
  statuses: ApplicationStatus[]
  accent: string
}

/** The five figures the brief asks for. Each tile links to the list filtered by the statuses it counts. */
const TILES: Tile[] = [
  { label: 'Total applications', value: (s) => s.total, icon: Files, statuses: [], accent: 'text-slate-600 bg-slate-100' },
  { label: 'Pending review', value: (s) => s.pendingReview, icon: Hourglass, statuses: ['SUBMITTED', 'UNDER_OPS_REVIEW', 'UNDER_CREDIT_REVIEW'], accent: 'text-sky-700 bg-sky-50' },
  { label: 'Awaiting documents', value: (s) => s.awaitingDocuments, icon: FileWarning, statuses: ['PENDING_DOCUMENTS'], accent: 'text-amber-700 bg-amber-50' },
  { label: 'Approved', value: (s) => s.approved, icon: CheckCircle2, statuses: ['APPROVED', 'READY_FOR_DISBURSEMENT'], accent: 'text-emerald-700 bg-emerald-50' },
  { label: 'Rejected', value: (s) => s.rejected, icon: Ban, statuses: ['REJECTED'], accent: 'text-rose-700 bg-rose-50' },
]

const QUEUES: Record<Exclude<Role, 'CUSTOMER'>, { title: string; description: string; query: ApplicationListQuery; empty: string }> = {
  OPS: {
    title: 'Operations queue',
    description: 'New applications and those under review',
    query: { status: ['SUBMITTED', 'UNDER_OPS_REVIEW'], sort: 'createdAt:asc', pageSize: 6 },
    empty: 'Nothing waiting for operations review.',
  },
  CREDIT: {
    title: 'Credit queue',
    description: 'Waiting for a credit decision or hand-over',
    query: { status: ['UNDER_CREDIT_REVIEW', 'APPROVED'], sort: 'updatedAt:asc', pageSize: 6 },
    empty: 'No applications waiting for credit.',
  },
  ADMIN: {
    title: 'Recent activity',
    description: 'Latest updated applications across all stages',
    query: { sort: 'updatedAt:desc', pageSize: 6 },
    empty: 'No applications yet.',
  },
}

function listLink(statuses: ApplicationStatus[]) {
  return statuses.length ? `/applications?status=${statuses.join(',')}` : '/applications'
}

function StaffDashboard({ role }: { role: Exclude<Role, 'CUSTOMER'> }) {
  const summary = useDashboardSummary()

  if (summary.isError) return <ErrorState message={summary.error.message} onRetry={() => void summary.refetch()} />

  return (
    <div className="space-y-6">
      <section aria-label="Key figures" className="grid grid-cols-2 gap-4 lg:grid-cols-5">
        {TILES.map((tile) => (
          <Link
            key={tile.label}
            to={listLink(tile.statuses)}
            className="group rounded-xl border border-slate-200 bg-white p-4 shadow-xs transition hover:border-brand-300 hover:shadow-sm focus-visible:outline-2 focus-visible:outline-brand-600"
          >
            <div className="flex items-center justify-between">
              <span className={cn('flex size-8 items-center justify-center rounded-lg', tile.accent)}>
                <tile.icon className="size-4" aria-hidden="true" />
              </span>
              <ArrowRight className="size-4 text-slate-300 transition group-hover:translate-x-0.5 group-hover:text-brand-600" aria-hidden="true" />
            </div>
            {summary.isPending ? (
              <Skeleton className="mt-4 h-8 w-16" />
            ) : (
              <p className="tabular mt-4 text-3xl font-semibold tracking-tight text-slate-900">{tile.value(summary.data)}</p>
            )}
            <p className="mt-1 text-sm text-slate-500">{tile.label}</p>
          </Link>
        ))}
      </section>

      <div className="grid gap-6 lg:grid-cols-5">
        <div className="lg:col-span-3">
          <WorkQueue {...QUEUES[role]} />
        </div>
        <div className="lg:col-span-2">
          <StatusBreakdown summary={summary.data} />
        </div>
      </div>
    </div>
  )
}

/**
 * Applications by status: one magnitude, so one hue. Labels and counts are
 * text (never colour alone), and each row is a link to the filtered list.
 */
function StatusBreakdown({ summary }: { summary: DashboardSummary | undefined }) {
  const max = summary ? Math.max(1, ...Object.values(summary.byStatus)) : 1
  return (
    <Card>
      <CardHeader title="Applications by status" description="Current stage of every application" icon={<ListChecks className="size-4" />} />
      <CardBody>
        <ul className="space-y-3.5">
          {APPLICATION_STATUSES.map((status) => {
            const count = summary?.byStatus[status] ?? 0
            const pct = summary?.total ? Math.round((count / summary.total) * 100) : 0
            return (
              <li key={status}>
                <Link
                  to={listLink([status])}
                  className="group block rounded-md focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand-600"
                  title={`${STATUS_META[status].label}: ${count} (${pct}% of total)`}
                >
                  <div className="flex items-baseline justify-between gap-3 text-sm">
                    <span className="text-slate-700 group-hover:text-slate-900">{STATUS_META[status].label}</span>
                    {summary ? (
                      <span className="tabular font-medium text-slate-900">
                        {count}
                        <span className="ml-1.5 text-xs font-normal text-slate-400">{pct}%</span>
                      </span>
                    ) : (
                      <Skeleton className="h-4 w-8" />
                    )}
                  </div>
                  <div className="mt-1.5 h-2 rounded bg-slate-100" aria-hidden="true">
                    <div
                      className="h-full rounded bg-brand-600 transition-all duration-500 group-hover:bg-brand-700"
                      style={{ width: `${(count / max) * 100}%`, minWidth: count ? '4px' : 0 }}
                    />
                  </div>
                </Link>
              </li>
            )
          })}
        </ul>
      </CardBody>
    </Card>
  )
}

function WorkQueue({ title, description, query, empty }: { title: string; description: string; query: ApplicationListQuery; empty: string }) {
  const { data, isPending, isError, error, refetch } = useApplications(query)
  const viewAll = `/applications?${new URLSearchParams({
    ...(query.status && { status: query.status.join(',') }),
    ...(query.sort && { sort: query.sort }),
  })}`

  return (
    <Card className="h-full">
      <CardHeader
        title={title}
        description={description}
        icon={<Hourglass className="size-4" />}
        actions={
          <Link to={viewAll} className="text-sm font-medium text-brand-700 hover:underline">
            View all
          </Link>
        }
      />
      {isPending ? (
        <div className="space-y-3 p-5">
          {Array.from({ length: 4 }, (_, i) => (
            <Skeleton key={i} className="h-12 w-full" />
          ))}
        </div>
      ) : isError ? (
        <ErrorState message={error.message} onRetry={() => void refetch()} />
      ) : data.data.length === 0 ? (
        <EmptyState icon={CheckCircle2} title="All caught up" description={empty} />
      ) : (
        <ul className="divide-y divide-slate-100">
          {data.data.map((app) => (
            <li key={app.id}>
              <Link to={`/applications/${app.id}`} className="flex items-center justify-between gap-4 px-5 py-3.5 hover:bg-slate-50">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-slate-900">{app.applicantName}</p>
                  <p className="mt-0.5 text-xs text-slate-500">
                    <span className="font-mono">{app.applicationNo}</span> · <span className="tabular">{formatINR(app.loanAmount)}</span> ·{' '}
                    {formatRelative(app.updatedAt)}
                  </p>
                </div>
                <StatusBadge status={app.status} size="sm" />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Card>
  )
}

/* ----------------------------- Customer ----------------------------- */

function CustomerDashboard() {
  const { data, isPending, isError, error, refetch } = useApplications({ sort: 'createdAt:desc', pageSize: 10 })

  if (isPending) return <Skeleton className="h-64 w-full rounded-xl" />
  if (isError) return <ErrorState message={error.message} onRetry={() => void refetch()} />

  const applications = data.data
  const current = applications.find((a) => a.status !== 'REJECTED' && a.status !== 'READY_FOR_DISBURSEMENT') ?? applications[0]
  const others = applications.filter((a) => a.id !== current?.id)

  if (!current) {
    return (
      <Card>
        <EmptyState
          icon={FilePlus2}
          title="Get a loan of up to ₹50 lakh"
          description="Apply online in about 5 minutes. Keep your PAN, Aadhaar, income proof and 6 months of bank statements ready."
          action={<ButtonLink to="/applications/new">Start your application</ButtonLink>}
          className="py-16"
        />
      </Card>
    )
  }

  const meta = STATUS_META[current.status]
  return (
    <div className="space-y-6">
      <Card className={cn(current.status === 'PENDING_DOCUMENTS' && 'border-amber-300')}>
        <CardBody className="p-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <p className="text-sm text-slate-500">
                {current.status === 'REJECTED' || current.status === 'READY_FOR_DISBURSEMENT' ? 'Latest application' : 'Current application'}
              </p>
              <p className="mt-1 font-mono text-lg font-semibold text-slate-900">{current.applicationNo}</p>
              <p className="tabular mt-1 text-2xl font-semibold tracking-tight text-slate-900">
                {formatINR(current.loanAmount)}
                <span className="ml-2 text-sm font-normal text-slate-500">for {current.tenureMonths} months</span>
              </p>
            </div>
            <StatusBadge status={current.status} />
          </div>
          <WorkflowStepper status={current.status} className="mt-8" />
          <div
            className={cn(
              'mt-6 flex flex-col gap-3 rounded-lg px-4 py-3 text-sm sm:flex-row sm:items-center sm:justify-between',
              current.status === 'PENDING_DOCUMENTS' ? 'bg-amber-50 text-amber-900' : 'bg-slate-50 text-slate-700',
            )}
          >
            <p>{meta.customerHint}</p>
            <ButtonLink to={`/applications/${current.id}`} size="sm" variant={current.status === 'PENDING_DOCUMENTS' ? 'primary' : 'secondary'}>
              {current.status === 'PENDING_DOCUMENTS' ? 'Upload documents' : 'View details'}
            </ButtonLink>
          </div>
        </CardBody>
      </Card>

      {others.length > 0 && (
        <Card>
          <CardHeader title="Previous applications" />
          <ul className="divide-y divide-slate-100">
            {others.map((app) => (
              <li key={app.id}>
                <Link to={`/applications/${app.id}`} className="flex items-center justify-between gap-4 px-5 py-3.5 hover:bg-slate-50">
                  <div>
                    <p className="font-mono text-sm font-medium text-slate-900">{app.applicationNo}</p>
                    <p className="tabular text-xs text-slate-500">
                      {formatINR(app.loanAmount)} · {formatRelative(app.createdAt)}
                    </p>
                  </div>
                  <StatusBadge status={app.status} size="sm" />
                </Link>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  )
}
