import { Link, useParams } from 'react-router'
import { ArrowLeft, Clock, FileX2, History } from 'lucide-react'
import { ButtonLink } from '@/components/ui/button'
import { Card, CardBody, CardHeader } from '@/components/ui/card'
import { Alert, EmptyState, ErrorState } from '@/components/ui/feedback'
import { Skeleton } from '@/components/ui/spinner'
import { DOCUMENT_TYPE_META, STATUS_META } from '@/constants/display'
import { useCurrentUser } from '@/features/auth/use-auth'
import { ApiError } from '@/lib/api-error'
import { formatDateTime } from '@/lib/format'
import type { ApplicationDetail } from '@/types/models'
import { ActionPanel } from '../components/action-panel'
import { ApplicantCard, CreditCheckCard, DecisionCard, EmploymentCard, LoanCard } from '../components/detail-cards'
import { DocumentsCard } from '../components/documents-card'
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

function ApplicationDetailView({ application }: { application: ApplicationDetail }) {
  const user = useCurrentUser()
  const isCustomer = user.role === 'CUSTOMER'

  return (
    <div className="animate-fade-in">
      <Link to="/applications" className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 hover:text-slate-800">
        <ArrowLeft className="size-4" aria-hidden="true" />
        {isCustomer ? 'My applications' : 'All applications'}
      </Link>

      <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="font-mono text-2xl font-semibold tracking-tight text-slate-900">{application.applicationNo}</h1>
            <StatusBadge status={application.status} />
          </div>
          <p className="mt-1 flex flex-wrap items-center gap-x-2 text-sm text-slate-500">
            <span>{application.applicant.fullName}</span>
            <span aria-hidden="true">·</span>
            <span className="inline-flex items-center gap-1">
              <Clock className="size-3.5" aria-hidden="true" /> Submitted {formatDateTime(application.createdAt)}
            </span>
          </p>
        </div>
        {!isCustomer && (
          <dl className="flex gap-6 text-sm">
            <div>
              <dt className="text-xs text-slate-500">Operations</dt>
              <dd className="font-medium text-slate-800">{application.assignedOps?.name ?? 'Unassigned'}</dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Credit</dt>
              <dd className="font-medium text-slate-800">{application.assignedCredit?.name ?? '—'}</dd>
            </div>
          </dl>
        )}
      </div>

      <Card className="mt-6">
        <CardBody className="py-6">
          <WorkflowStepper status={application.status} />
          {isCustomer && <p className="mt-6 text-center text-sm text-slate-600">{STATUS_META[application.status].customerHint}</p>}
        </CardBody>
      </Card>

      {application.status === 'PENDING_DOCUMENTS' && <PendingDocumentsNotice application={application} isCustomer={isCustomer} />}

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <ActionPanel application={application} />
          {application.decision && <DecisionCard decision={application.decision} />}
          <DocumentsCard application={application} />
          <ApplicantCard application={application} />
          <EmploymentCard application={application} />
        </div>
        <div className="space-y-6">
          <LoanCard application={application} />
          {application.creditCheck && <CreditCheckCard creditCheck={application.creditCheck} />}
          <Card>
            <CardHeader title="Activity" icon={<History className="size-4" />} description="Every status change is recorded" />
            <CardBody>
              <Timeline entries={application.timeline} />
            </CardBody>
          </Card>
        </div>
      </div>
    </div>
  )
}

function PendingDocumentsNotice({ application, isCustomer }: { application: ApplicationDetail; isCustomer: boolean }) {
  const request = [...application.timeline].reverse().find((t) => t.action === 'REQUEST_DOCUMENTS')
  const names = application.requestedDocuments.map((t) => DOCUMENT_TYPE_META[t].label).join(', ')
  return (
    <Alert
      tone="warning"
      className="mt-6"
      title={isCustomer ? `Action needed: please upload ${names}` : `Waiting for customer: ${names}`}
    >
      {request?.remarks && (
        <p>
          <span className="font-medium">{request.actor.name}:</span> “{request.remarks}”
        </p>
      )}
      {isCustomer && <p className="mt-1">Upload the documents below, then click “Resubmit for review”.</p>}
    </Alert>
  )
}

function DetailSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading application">
      <Skeleton className="h-4 w-32" />
      <Skeleton className="mt-4 h-8 w-72" />
      <Skeleton className="mt-2 h-4 w-56" />
      <Skeleton className="mt-6 h-28 w-full rounded-xl" />
      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Skeleton className="h-64 rounded-xl" />
          <Skeleton className="h-48 rounded-xl" />
        </div>
        <Skeleton className="h-80 rounded-xl" />
      </div>
    </div>
  )
}
