import { useState } from 'react'
import { Link } from 'react-router'
import {
  ArrowRight,
  BarChart3,
  CalendarDays,
  CheckCircle2,
  Clock3,
  FilePlus2,
  Files,
  IndianRupee,
  Inbox,
  ListChecks,
  Percent,
  Search,
  Sparkles,
} from 'lucide-react'
import { ButtonLink } from '@/components/ui/button'
import { Card, CardBody, CardHeader } from '@/components/ui/card'
import { EmptyState, ErrorState } from '@/components/ui/feedback'
import { Skeleton } from '@/components/ui/spinner'
import { Chip, Kbd } from '@/components/ui/badge'
import { IconTile } from '@/components/ui/icon-tile'
import { SegmentedControl } from '@/components/ui/segmented'
import { ProgressRing } from '@/components/ui/charts'
import { KpiCard } from '@/components/ui/stat-cards'
import { useCommandPalette } from '@/components/layout/command-palette-context'
import { ROLE_LABEL, STATUS_META } from '@/constants/display'
import { useCurrentUser } from '@/features/auth/use-auth'
import { StatusBadge } from '@/features/applications/components/status-badge'
import { WorkflowStepper } from '@/features/applications/components/workflow-stepper'
import { useApplications } from '@/features/applications/queries'
import { STATUS_PROGRESS } from '@/features/applications/list-tabs'
import { cn } from '@/lib/cn'
import { formatINR, formatINRCompact, formatRelative } from '@/lib/format'
import type { ApplicationListQuery } from '@/types/api'
import type { DashboardPeriod, Role } from '@/types/enums'
import { useDashboardSummary } from './api'
import { VolumeChart } from './volume-chart'
import { PipelineOverview } from './pipeline-overview'
import { OutcomeDonut } from './outcome-donut'

const NOW = new Date()
const greeting = (hour: number) => (hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening')

export function DashboardPage() {
  const user = useCurrentUser()
  return <div className="space-y-6">{user.role === 'CUSTOMER' ? <CustomerDashboard /> : <StaffDashboard role={user.role} />}</div>
}

/* ------------------------------- Hero ------------------------------- */

const SUGGESTIONS: Record<Role, { label: string; to: string }[]> = {
  CUSTOMER: [
    { label: 'Apply for a loan', to: '/applications/new' },
    { label: 'My applications', to: '/applications' },
  ],
  OPS: [
    { label: 'Needs my action', to: '/applications?tab=action' },
    { label: 'Pending documents', to: '/applications?tab=docs' },
    { label: 'Assigned to me', to: '/applications?mine=1' },
  ],
  CREDIT: [
    { label: 'Credit queue', to: '/applications?tab=action' },
    { label: 'Approved, not handed over', to: '/applications?tab=approved' },
    { label: 'Rejected', to: '/applications?tab=rejected' },
  ],
  ADMIN: [
    { label: 'Team & access', to: '/users' },
    { label: 'All applications', to: '/applications' },
    { label: 'Ready to disburse', to: '/applications?tab=disbursed' },
  ],
}

function Hero({ subtitle, className }: { subtitle: string; className?: string }) {
  const user = useCurrentUser()
  const palette = useCommandPalette()
  const firstName = user.name.split(' ')[0]
  return (
    <section className={cn('relative overflow-hidden rounded-3xl border border-slate-200/80 bg-white p-6 shadow-card sm:p-8', className)} aria-label="Welcome">
      <div className="pointer-events-none absolute -top-24 -right-16 size-72 rounded-full bg-brand-100/60 blur-3xl" aria-hidden="true" />
      <div className="pointer-events-none absolute -bottom-28 left-1/3 size-64 rounded-full bg-sky-100/50 blur-3xl" aria-hidden="true" />
      <div className="relative">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-50 px-3 py-1 text-[11px] font-semibold tracking-[0.08em] text-brand-800 uppercase ring-1 ring-inset ring-brand-100">
            <Sparkles className="size-3.5" aria-hidden="true" />
            {greeting(NOW.getHours())}
          </span>
          <Chip icon={<CalendarDays className="size-3.5 text-slate-400" />}>
            {NOW.toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' })}
          </Chip>
          <Chip className="hidden sm:inline-flex">{ROLE_LABEL[user.role]}</Chip>
        </div>
        <h1 className="mt-4 text-3xl font-semibold tracking-tight text-slate-900 sm:text-[34px]">
          Hello, <span className="text-brand-700">{firstName}</span>
        </h1>
        <p className="mt-1.5 max-w-2xl text-[15px] text-slate-500">{subtitle}</p>

        <button
          type="button"
          onClick={palette.open}
          className="mt-6 flex h-12 w-full max-w-2xl items-center gap-3 rounded-2xl bg-white px-4 text-left text-sm text-slate-400 shadow-sm ring-1 ring-slate-200 transition hover:ring-brand-300"
        >
          <Search className="size-[18px] text-brand-700" aria-hidden="true" />
          <span className="flex-1">Jump to an application, page or action…</span>
          <span className="hidden items-center gap-1 sm:flex">
            <Kbd>Ctrl</Kbd>
            <Kbd>K</Kbd>
          </span>
        </button>
        <div className="mt-3 flex flex-wrap gap-2">
          {SUGGESTIONS[user.role].map((s) => (
            <Link
              key={s.to}
              to={s.to}
              className="inline-flex items-center gap-1 rounded-full bg-slate-100/80 px-3 py-1.5 text-xs font-medium text-slate-600 transition hover:bg-brand-50 hover:text-brand-800"
            >
              {s.label}
              <ArrowRight className="size-3" aria-hidden="true" />
            </Link>
          ))}
        </div>
      </div>
    </section>
  )
}

/* ------------------------------ Staff ------------------------------ */

const PERIOD_LABEL: Record<DashboardPeriod, string> = { '1M': 'previous month', '3M': 'previous 3 months', '6M': 'previous 6 months', '1Y': 'previous year' }

function StaffDashboard({ role }: { role: Exclude<Role, 'CUSTOMER'> }) {
  const [period, setPeriod] = useState<DashboardPeriod>('3M')
  const summary = useDashboardSummary(period)
  const s = summary.data
  const insights = s?.insights

  if (summary.isError) return <ErrorState message={summary.error.message} onRetry={() => void summary.refetch()} />

  const subtitle = !s
    ? 'Loading your workspace…'
    : role === 'OPS'
      ? `${s.byStatus.SUBMITTED + s.byStatus.UNDER_OPS_REVIEW} applications are with operations and ${s.awaitingDocuments} are waiting on customer documents.`
      : role === 'CREDIT'
        ? `${s.byStatus.UNDER_CREDIT_REVIEW} applications are waiting for a credit decision and ${s.byStatus.APPROVED} are approved, ready to hand over.`
        : `${s.total} applications across the pipeline; ${s.pendingReview} are in review right now.`

  const series = insights?.series ?? []
  const rateSeries = series.map((p) => (p.approved + p.rejected ? (p.approved / (p.approved + p.rejected)) * 100 : 0))

  return (
    <>
      <div className="stagger grid gap-5 xl:grid-cols-12">
        <Hero subtitle={subtitle} className="xl:col-span-8" />
        <WorkQueue role={role} className="xl:col-span-4 xl:row-span-2" />
        <PipelineOverview summary={s} className="xl:col-span-8" />
      </div>

      <section aria-labelledby="perf-heading" className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 id="perf-heading" className="text-lg font-semibold tracking-tight text-slate-900">
              Performance
            </h2>
            <p className="text-sm text-slate-500">Compared with the {PERIOD_LABEL[period]}.</p>
          </div>
          <SegmentedControl
            label="Period"
            variant="solid"
            value={period}
            onChange={setPeriod}
            options={[
              { value: '1M', label: '1M' },
              { value: '3M', label: '3M' },
              { value: '6M', label: '6M' },
              { value: '1Y', label: '1Y' },
            ]}
          />
        </div>

        <div className={cn('stagger grid gap-4 transition-opacity sm:grid-cols-2 xl:grid-cols-4', summary.isPlaceholderData && 'opacity-70')}>
          <KpiCard
            featured
            label="Sanctioned amount"
            icon={IndianRupee}
            value={insights?.sanctionedAmount.current}
            format={formatINRCompact}
            trend={insights?.sanctionedAmount}
            series={series.map((p) => p.approved)}
            footnote={insights && `${formatINRCompact(insights.sanctionedAmount.previous)} in the ${PERIOD_LABEL[period]}`}
          />
          <KpiCard
            label="Applications received"
            icon={Inbox}
            accent="blue"
            value={insights?.submitted.current}
            trend={insights?.submitted}
            series={series.map((p) => p.submitted)}
            footnote={insights && `${insights.submitted.previous} in the ${PERIOD_LABEL[period]}`}
          />
          <KpiCard
            label="Approval rate"
            icon={Percent}
            accent="teal"
            value={insights?.approvalRate.current}
            format={(n) => n.toFixed(1)}
            unit="%"
            trend={insights?.approvalRate}
            series={rateSeries}
            footnote="Approvals ÷ credit decisions"
          />
          <KpiCard
            label="Avg. turnaround"
            icon={Clock3}
            accent="violet"
            value={insights?.avgTurnaroundDays.current}
            format={(n) => n.toFixed(1)}
            unit="days"
            trend={insights && { ...insights.avgTurnaroundDays, lowerIsBetter: true }}
            footnote="Submission → credit decision · lower is better"
          />
        </div>

        <div className="grid gap-5 xl:grid-cols-12">
          <Card className="animate-rise xl:col-span-8">
            <CardHeader
              eyebrow="Volume"
              title={`Applications received per ${insights?.granularity ?? 'week'}`}
              description="Hover a bar to see approvals and rejections in that period"
              icon={<IconTile icon={BarChart3} tone="blue" />}
            />
            <CardBody>{insights ? <VolumeChart key={period} insights={insights} /> : <Skeleton className="h-80 w-full rounded-xl" />}</CardBody>
          </Card>
          <OutcomeDonut insights={insights} periodLabel={PERIOD_LABEL[period]} className="xl:col-span-4" />
        </div>
      </section>
    </>
  )
}

interface QueueOption {
  value: string
  label: string
  query: ApplicationListQuery
  /** Query string for "View all", matching the same filter on the list page. */
  link: string
}

const QUEUE_FILTERS: Record<Exclude<Role, 'CUSTOMER'>, { title: string; options: QueueOption[]; empty: string }> = {
  OPS: {
    title: 'Your queue',
    options: [
      { value: 'all', label: 'All', query: { status: ['SUBMITTED', 'UNDER_OPS_REVIEW'], sort: 'createdAt:asc' }, link: 'tab=action' },
      { value: 'new', label: 'New', query: { status: ['SUBMITTED'], sort: 'createdAt:asc' }, link: 'status=SUBMITTED' },
      { value: 'mine', label: 'Mine', query: { status: ['UNDER_OPS_REVIEW'], assignedToMe: true, sort: 'updatedAt:asc' }, link: 'status=UNDER_OPS_REVIEW&mine=1' },
    ],
    empty: 'Nothing waiting for operations review.',
  },
  CREDIT: {
    title: 'Your queue',
    options: [
      { value: 'all', label: 'All', query: { status: ['UNDER_CREDIT_REVIEW', 'APPROVED'], sort: 'updatedAt:asc' }, link: 'tab=action' },
      { value: 'review', label: 'To decide', query: { status: ['UNDER_CREDIT_REVIEW'], sort: 'updatedAt:asc' }, link: 'status=UNDER_CREDIT_REVIEW' },
      { value: 'approved', label: 'To hand over', query: { status: ['APPROVED'], sort: 'updatedAt:asc' }, link: 'tab=approved' },
    ],
    empty: 'No applications waiting for credit.',
  },
  ADMIN: {
    title: 'Recent activity',
    options: [
      { value: 'all', label: 'All', query: { sort: 'updatedAt:desc' }, link: 'sort=updatedAt:desc' },
      { value: 'open', label: 'In review', query: { status: ['SUBMITTED', 'UNDER_OPS_REVIEW', 'UNDER_CREDIT_REVIEW'], sort: 'updatedAt:desc' }, link: 'tab=review' },
      { value: 'closed', label: 'Decided', query: { status: ['APPROVED', 'REJECTED', 'READY_FOR_DISBURSEMENT'], sort: 'updatedAt:desc' }, link: 'status=APPROVED,REJECTED,READY_FOR_DISBURSEMENT' },
    ],
    empty: 'No applications yet.',
  },
}

function WorkQueue({ role, className }: { role: Exclude<Role, 'CUSTOMER'>; className?: string }) {
  const config = QUEUE_FILTERS[role]
  const [filter, setFilter] = useState(config.options[0]!.value)
  const option = config.options.find((o) => o.value === filter) ?? config.options[0]!
  const { data, isPending, isError, error, refetch } = useApplications({ ...option.query, pageSize: 6 })

  return (
    <Card className={cn('flex flex-col', className)}>
      <div className="flex items-center justify-between gap-3 px-5 pt-5">
        <div className="flex items-center gap-3">
          <IconTile icon={ListChecks} tone="dark" />
          <div>
            <h2 className="text-[15px] font-semibold text-slate-900">{config.title}</h2>
            <p className="text-xs text-slate-500">{ROLE_LABEL[role]}</p>
          </div>
        </div>
        {data && <span className="tabular rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700">{data.meta.total}</span>}
      </div>
      <div className="flex gap-1.5 px-5 pt-4" role="group" aria-label="Queue filter">
        {config.options.map((o) => (
          <button
            key={o.value}
            type="button"
            aria-pressed={filter === o.value}
            onClick={() => setFilter(o.value)}
            className={cn(
              'h-8 rounded-full px-3.5 text-xs font-medium transition-colors',
              filter === o.value ? 'bg-brand-700 text-white shadow-sm' : 'bg-slate-100 text-slate-600 hover:bg-slate-200',
            )}
          >
            {o.label}
          </button>
        ))}
      </div>
      <div className="mt-3 flex-1">
        {isPending ? (
          <div className="space-y-3 p-5">
            {Array.from({ length: 5 }, (_, i) => (
              <Skeleton key={i} className="h-12 w-full rounded-xl" />
            ))}
          </div>
        ) : isError ? (
          <ErrorState message={error.message} onRetry={() => void refetch()} />
        ) : data.data.length === 0 ? (
          <EmptyState icon={CheckCircle2} title="All caught up" description={config.empty} />
        ) : (
          <ul className="stagger space-y-1 px-3" key={filter}>
            {data.data.map((app) => (
              <li key={app.id}>
                <Link to={`/applications/${app.id}`} className="group flex items-center gap-3 rounded-xl px-2 py-2.5 transition-all hover:translate-x-0.5 hover:bg-slate-50">
                  <ProgressRing value={STATUS_PROGRESS[app.status]} size={32} label={STATUS_META[app.status].label} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-slate-900">{app.applicantName}</p>
                    <p className="truncate text-xs text-slate-500">
                      <span className="font-mono">{app.applicationNo}</span> · <span className="tabular">{formatINRCompact(app.loanAmount)}</span>
                    </p>
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-1">
                    <StatusBadge status={app.status} size="sm" />
                    <span className="text-[11px] text-slate-400">{formatRelative(app.updatedAt)}</span>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
      {data && data.meta.total > 0 && (
        <div className="mt-3 flex items-center justify-between border-t border-slate-100 px-5 py-3 text-xs text-slate-500">
          <span>
            Showing <span className="tabular font-semibold text-slate-800">{data.data.length}</span> of{' '}
            <span className="tabular font-semibold text-slate-800">{data.meta.total}</span>
          </span>
          <Link to={`/applications?${option.link}`} className="inline-flex items-center gap-1 font-semibold text-brand-700 hover:text-brand-800">
            View all <ArrowRight className="size-3.5" aria-hidden="true" />
          </Link>
        </div>
      )}
    </Card>
  )
}

/* ----------------------------- Customer ----------------------------- */

function CustomerDashboard() {
  const { data, isPending, isError, error, refetch } = useApplications({ sort: 'createdAt:desc', pageSize: 10 })

  if (isPending)
    return (
      <>
        <Skeleton className="h-64 w-full rounded-3xl" />
        <Skeleton className="h-64 w-full rounded-2xl" />
      </>
    )
  if (isError) return <ErrorState message={error.message} onRetry={() => void refetch()} />

  const applications = data.data
  const current = applications.find((a) => a.status !== 'REJECTED' && a.status !== 'READY_FOR_DISBURSEMENT') ?? applications[0]
  const others = applications.filter((a) => a.id !== current?.id)

  const subtitle = !current
    ? 'Apply for a personal loan of up to ₹50 lakh in about 5 minutes.'
    : current.status === 'PENDING_DOCUMENTS'
      ? 'We need a few documents from you to continue with your application.'
      : 'Here is where your loan application stands.'

  return (
    <>
      <Hero subtitle={subtitle} />
      {!current ? (
        <Card>
          <EmptyState
            icon={FilePlus2}
            title="Get a loan of up to ₹50 lakh"
            description="Keep your PAN, Aadhaar, income proof and 6 months of bank statements ready."
            action={<ButtonLink to="/applications/new">Start your application</ButtonLink>}
            className="py-16"
          />
        </Card>
      ) : (
        <div className="grid gap-5 xl:grid-cols-12">
          <Card className={cn('xl:col-span-8', current.status === 'PENDING_DOCUMENTS' && 'ring-2 ring-amber-200')}>
            <CardBody className="p-6">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                <div>
                  <p className="text-[11px] font-semibold tracking-[0.08em] text-slate-500 uppercase">
                    {current.status === 'REJECTED' || current.status === 'READY_FOR_DISBURSEMENT' ? 'Latest application' : 'Current application'}
                  </p>
                  <p className="mt-1 font-mono text-sm font-semibold text-slate-600">{current.applicationNo}</p>
                  <p className="tabular mt-2 text-3xl font-semibold tracking-tight text-slate-900">
                    {formatINR(current.loanAmount)}
                    <span className="ml-2 text-sm font-normal text-slate-500">for {current.tenureMonths} months</span>
                  </p>
                </div>
                <StatusBadge status={current.status} />
              </div>
              <WorkflowStepper status={current.status} className="mt-8" />
              <div
                className={cn(
                  'mt-6 flex flex-col gap-3 rounded-2xl px-4 py-3.5 text-sm sm:flex-row sm:items-center sm:justify-between',
                  current.status === 'PENDING_DOCUMENTS' ? 'bg-amber-50 text-amber-900' : 'bg-slate-50 text-slate-700',
                )}
              >
                <p>{STATUS_META[current.status].customerHint}</p>
                <ButtonLink to={`/applications/${current.id}`} size="sm" variant={current.status === 'PENDING_DOCUMENTS' ? 'primary' : 'secondary'}>
                  {current.status === 'PENDING_DOCUMENTS' ? 'Upload documents' : 'View details'}
                </ButtonLink>
              </div>
            </CardBody>
          </Card>

          <Card className="xl:col-span-4">
            <CardHeader eyebrow="History" title="Previous applications" icon={<IconTile icon={Files} tone="slate" />} />
            {others.length === 0 ? (
              <p className="px-5 pb-6 text-sm text-slate-500">This is your first application with us.</p>
            ) : (
              <ul className="space-y-1 px-3 pb-3">
                {others.map((app) => (
                  <li key={app.id}>
                    <Link to={`/applications/${app.id}`} className="flex items-center justify-between gap-4 rounded-xl px-2 py-2.5 hover:bg-slate-50">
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
            )}
          </Card>
        </div>
      )}
    </>
  )
}
