import { useState } from 'react'
import { Link, useParams } from 'react-router'
import { ArrowLeft, CalendarDays, FileText, FileX2, FolderOpen, GitBranch, History, IndianRupee, RefreshCcw, UserRound, UsersRound } from 'lucide-react'
import { ButtonLink } from '@/components/ui/button'
import { Card, CardBody, CardHeader } from '@/components/ui/card'
import { Alert, EmptyState, ErrorState } from '@/components/ui/feedback'
import { Skeleton } from '@/components/ui/spinner'
import { IconTile } from '@/components/ui/icon-tile'
import { InfoCard } from '@/components/ui/stat-cards'
import { Tabs } from '@/components/ui/tabs'
import { Avatar } from '@/components/ui/avatar'
import { DOCUMENT_TYPE_META, PURPOSE_LABEL, STATUS_META, TIMELINE_ACTION_LABEL } from '@/constants/display'
import { useCurrentUser } from '@/features/auth/use-auth'
import { ApiError } from '@/lib/api-error'
import { formatDate, formatDateTime, formatINR, formatMonths, formatRelative } from '@/lib/format'
import type { ApplicationDetail } from '@/types/models'
import { ActionPanel } from '../components/action-panel'
import { ApplicantCard, CreditCheckCard, DecisionCard, EmploymentCard, LoanCard } from '../components/detail-cards'
import { DocumentsCard } from '../components/documents-card'
import { ReviewPath } from '../components/review-path'
import { StatusBadge } from '../components/status-badge'
import { Timeline } from '../components/timeline'
import { WorkflowStepper } from '../components/workflow-stepper'
import { useApplication } from '../queries'

export function ApplicationDetailPage() {
  const { id = '' } = useParams()
  const { data: application, isPending, isError, error, refetch } = useApplication(id)

  if (isPending) return <DetailSkeleton />
  if (isError) {
    if (error instanceof ApiError && error.status === 404) {
      return (
        <EmptyState
          icon={FileX2}
          title="Application not found"
          description="It may not exist, or you may not have access to it."
          action={<ButtonLink to="/applications">Back to applications</ButtonLink>}
          className="py-24"
        />
      )
    }
    return <ErrorState message={error.message} onRetry={() => void refetch()} />
  }

  return <ApplicationDetailView application={application} />
}

type DetailTab = 'review' | 'documents' | 'applicant' | 'activity'

function ApplicationDetailView({ application }: { application: ApplicationDetail }) {
  const user = useCurrentUser()
  const isCustomer = user.role === 'CUSTOMER'
  const { permissions, status } = application
  const documentsFirst = permissions.canUploadDocuments || permissions.canReviewDocuments || status === 'PENDING_DOCUMENTS'
  const [tab, setTab] = useState<DetailTab>(documentsFirst ? 'documents' : 'review')
  const documentTypes = new Set(application.documents.map((d) => d.docType)).size

  return (
    <div className="animate-rise space-y-5">
      <Card>
        <div className="flex flex-col gap-5 p-5 sm:p-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex min-w-0 items-center gap-4">
            <Link
              to="/applications"
              className="flex size-10 shrink-0 items-center justify-center rounded-xl text-slate-500 ring-1 ring-slate-200 transition hover:bg-slate-50 hover:text-slate-900"
              aria-label={isCustomer ? 'Back to my applications' : 'Back to all applications'}
            >
              <ArrowLeft className="size-4" />
            </Link>
            <IconTile icon={FileText} tone="dark" size="lg" className="hidden sm:flex" />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="font-mono text-xl font-semibold tracking-tight text-slate-900 sm:text-2xl">{application.applicationNo}</h1>
                <StatusBadge status={status} />
              </div>
              <p className="mt-1 text-sm text-slate-500">
                {PURPOSE_LABEL[application.loan.purpose]} loan · {formatMonths(application.loan.tenureMonths)} · updated {formatRelative(application.updatedAt)}
              </p>
            </div>
          </div>
          <ActionPanel application={application} />
        </div>
        <div className="border-t border-slate-100 px-5 py-6 sm:px-8">
          <WorkflowStepper status={status} />
          {isCustomer && <p className="mt-5 text-center text-sm text-slate-600">{STATUS_META[status].customerHint}</p>}
        </div>
      </Card>

      <div className="stagger grid grid-cols-2 gap-4 xl:grid-cols-4">
        <InfoCard label="Loan amount" icon={IndianRupee} tone="brand">
          <span className="tabular text-xl">{formatINR(application.loan.amount)}</span>
        </InfoCard>
        <InfoCard label="Applicant" icon={UserRound} tone="blue">
          <span className="flex items-center gap-2">
            <Avatar name={application.applicant.fullName} size="xs" />
            <span className="truncate">{application.applicant.fullName}</span>
          </span>
        </InfoCard>
        <InfoCard label="Submitted" icon={CalendarDays} tone="violet">
          <span title={formatDateTime(application.createdAt)}>{formatDate(application.createdAt)}</span>
        </InfoCard>
        {isCustomer ? (
          <InfoCard label="Last updated" icon={RefreshCcw} tone="teal">
            {formatRelative(application.updatedAt)}
          </InfoCard>
        ) : (
          <InfoCard label="Assigned team" icon={UsersRound} tone="teal">
            <span className="block truncate">{application.assignedOps?.name ?? 'Unassigned'}</span>
            <span className="block truncate text-xs font-normal text-slate-500">Credit: {application.assignedCredit?.name ?? '—'}</span>
          </InfoCard>
        )}
      </div>

      {status === 'PENDING_DOCUMENTS' && <PendingDocumentsNotice application={application} isCustomer={isCustomer} />}

      <div className="grid gap-5 xl:grid-cols-12">
        <div className="min-w-0 space-y-4 xl:col-span-8">
          <Tabs<DetailTab>
            label="Application sections"
            value={tab}
            onChange={setTab}
            items={[
              { value: 'review', label: 'Review path', icon: GitBranch, count: 5 },
              { value: 'documents', label: 'Documents', icon: FolderOpen, count: documentTypes },
              { value: 'applicant', label: 'Applicant', icon: UserRound },
              { value: 'activity', label: 'Activity', icon: History, count: application.timeline.length },
            ]}
          />
          <div role="tabpanel" className="animate-rise space-y-4" key={tab}>
            {tab === 'review' && (
              <Card>
                <CardHeader eyebrow="Workflow" title="Review path" description="Every stage, who owns it and where it stands" icon={<IconTile icon={GitBranch} tone="dark" />} />
                <CardBody>
                  <ReviewPath application={application} />
                </CardBody>
              </Card>
            )}
            {tab === 'documents' && <DocumentsCard application={application} />}
            {tab === 'applicant' && (
              <div className="grid gap-4 2xl:grid-cols-2">
                <ApplicantCard application={application} />
                <EmploymentCard application={application} />
              </div>
            )}
            {tab === 'activity' && (
              <Card>
                <CardHeader eyebrow="Audit trail" title="Activity" description="Every status change is recorded with who, when and why" icon={<IconTile icon={History} tone="slate" />} />
                <CardBody>
                  <Timeline entries={application.timeline} />
                </CardBody>
              </Card>
            )}
          </div>
        </div>

        <aside className="stagger space-y-4 xl:col-span-4" aria-label="Summary">
          {application.decision && <DecisionCard decision={application.decision} />}
          <LoanCard application={application} />
          {application.creditCheck && <CreditCheckCard creditCheck={application.creditCheck} />}
          <LatestActivity application={application} onViewAll={() => setTab('activity')} />
        </aside>
      </div>
    </div>
  )
}

function LatestActivity({ application, onViewAll }: { application: ApplicationDetail; onViewAll: () => void }) {
  const recent = [...application.timeline].reverse().slice(0, 4)
  return (
    <Card>
      <CardHeader
        eyebrow="Latest"
        title="Recent activity"
        icon={<IconTile icon={History} tone="slate" />}
        actions={
          <button type="button" onClick={onViewAll} className="text-[13px] font-semibold text-brand-700 hover:text-brand-800">
            View all
          </button>
        }
      />
      <ul className="space-y-1 px-3 pb-3">
        {recent.map((entry) => {
          const Icon = STATUS_META[entry.toStatus].icon
          return (
            <li key={entry.id} className="flex items-start gap-3 rounded-xl px-2 py-2.5">
              <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-600">
                <Icon className="size-4" aria-hidden="true" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-[13px] font-medium text-slate-900">{TIMELINE_ACTION_LABEL[entry.action]}</p>
                <p className="truncate text-xs text-slate-500">
                  {entry.actor.name} ·{' '}
                  <time dateTime={entry.createdAt} title={formatDateTime(entry.createdAt)}>
                    {formatRelative(entry.createdAt)}
                  </time>
                </p>
              </div>
            </li>
          )
        })}
      </ul>
    </Card>
  )
}

function PendingDocumentsNotice({ application, isCustomer }: { application: ApplicationDetail; isCustomer: boolean }) {
  const request = [...application.timeline].reverse().find((t) => t.action === 'REQUEST_DOCUMENTS')
  const names = application.requestedDocuments.map((t) => DOCUMENT_TYPE_META[t].label).join(', ')
  return (
    <Alert tone="warning" title={isCustomer ? `Action needed: please upload ${names}` : `Waiting for customer: ${names}`}>
      {request?.remarks && (
        <p>
          <span className="font-medium">{request.actor.name}:</span> “{request.remarks}”
        </p>
      )}
      {isCustomer && <p className="mt-1">Upload the documents in the Documents tab, then click “Resubmit for review”.</p>}
    </Alert>
  )
}

function DetailSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading application" className="space-y-5">
      <Skeleton className="h-52 w-full rounded-2xl" />
      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        {Array.from({ length: 4 }, (_, i) => (
          <Skeleton key={i} className="h-24 rounded-2xl" />
        ))}
      </div>
      <div className="grid gap-5 xl:grid-cols-12">
        <Skeleton className="h-96 rounded-2xl xl:col-span-8" />
        <Skeleton className="h-96 rounded-2xl xl:col-span-4" />
      </div>
    </div>
  )
}
