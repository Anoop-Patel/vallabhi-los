import { http } from 'msw'
import { actionSchemas, createApplicationSchema } from '@/schemas'
import { APPLICATION_STATUSES, WORKFLOW_ACTIONS, type ApplicationStatus, type WorkflowAction } from '@/types/enums'
import { db, newId } from '../server/db'
import {
  authenticate,
  authorize,
  errors,
  handle,
  HttpError,
  ok,
  okList,
  paginate,
  readJson,
  readPagination,
  validate,
} from '../server/http'
import { documentsOf, toDetail, toSummary, toTimeline } from '../server/serializers'
import type { ApplicationRecord, DbState, UserRecord } from '../server/types'
import { canViewApplication, checkGuards, getTransition, isOpen, isRoleAllowed, mockBureauScore } from '../server/workflow'
import { API } from './base'

const STATUS_LABEL: Record<ApplicationStatus, string> = {
  SUBMITTED: 'Submitted',
  UNDER_OPS_REVIEW: 'Under Operations Review',
  PENDING_DOCUMENTS: 'Pending Documents',
  UNDER_CREDIT_REVIEW: 'Under Credit Review',
  APPROVED: 'Approved',
  REJECTED: 'Rejected',
  READY_FOR_DISBURSEMENT: 'Ready for Disbursement',
}

/** Load an application the caller may see; otherwise 404 (never reveal that it exists). */
export function findVisibleApplication(id: string, user: UserRecord): ApplicationRecord {
  const app = db.state.applications.find((a) => a.id === id)
  if (!app || !canViewApplication(app, user)) throw errors.notFound('Application')
  return app
}

function parseAction(slug: string): WorkflowAction {
  const action = slug.toUpperCase().replace(/-/g, '_') as WorkflowAction
  if (!WORKFLOW_ACTIONS.includes(action)) throw errors.notFound('Action')
  return action
}

function parseStatuses(value: string | null): ApplicationStatus[] {
  if (!value) return []
  const statuses = value.split(',').map((s) => s.trim()).filter(Boolean)
  const invalid = statuses.filter((s) => !APPLICATION_STATUSES.includes(s as ApplicationStatus))
  if (invalid.length) throw errors.validation([{ field: 'status', message: `Unknown status: ${invalid.join(', ')}` }])
  return statuses as ApplicationStatus[]
}

const SORT_FIELDS = {
  createdAt: (a: ApplicationRecord) => a.createdAt,
  updatedAt: (a: ApplicationRecord) => a.updatedAt,
  loanAmount: (a: ApplicationRecord) => a.loan.amount,
} as const

function parseSort(value: string | null) {
  const [field = 'createdAt', direction = 'desc'] = (value ?? 'createdAt:desc').split(':')
  if (!(field in SORT_FIELDS) || !['asc', 'desc'].includes(direction)) {
    throw errors.validation([{ field: 'sort', message: 'Use createdAt|updatedAt|loanAmount with :asc or :desc' }])
  }
  return { key: SORT_FIELDS[field as keyof typeof SORT_FIELDS], dir: direction === 'asc' ? 1 : -1 }
}

/** Apply a validated workflow action inside a transaction. */
function applyAction(
  draft: DbState,
  appId: string,
  action: WorkflowAction,
  input: { remarks?: string; requestedDocuments?: ApplicationRecord['requestedDocuments']; sanctionedAmount?: number; interestRate?: number },
  user: UserRecord,
): ApplicationRecord {
  const app = draft.applications.find((a) => a.id === appId)!
  const transition = getTransition(action)
  const now = new Date().toISOString()

  switch (action) {
    case 'START_OPS_REVIEW':
      app.assignedOpsId = user.id
      break
    case 'REQUEST_DOCUMENTS':
      app.requestedDocuments = input.requestedDocuments ?? []
      app.documentsRequestedAt = now
      break
    case 'RESUBMIT_DOCUMENTS':
      app.requestedDocuments = []
      break
    case 'FORWARD_TO_CREDIT':
      app.creditCheck = { score: mockBureauScore(app.applicant.pan), source: 'MOCK_BUREAU', fetchedAt: now }
      break
    case 'APPROVE':
    case 'REJECT':
      app.assignedCreditId = user.id
      app.decision = {
        outcome: action === 'APPROVE' ? 'APPROVED' : 'REJECTED',
        sanctionedAmount: action === 'APPROVE' ? (input.sanctionedAmount ?? null) : null,
        interestRate: action === 'APPROVE' ? (input.interestRate ?? null) : null,
        remarks: input.remarks ?? '',
        decidedById: user.id,
        decidedAt: now,
      }
      break
    case 'MARK_READY_FOR_DISBURSEMENT':
      break
  }

  draft.history.push({
    id: newId(),
    applicationId: app.id,
    action,
    fromStatus: app.status,
    toStatus: transition.to,
    actorId: user.id,
    remarks: input.remarks?.trim() || null,
    createdAt: now,
  })
  app.status = transition.to
  app.version += 1
  app.updatedAt = now
  return app
}

export const applicationHandlers = [
  http.get(
    `${API}/applications`,
    handle(({ request }) => {
      const user = authenticate(request)
      const url = new URL(request.url)
      const { page, pageSize } = readPagination(url)
      const statuses = parseStatuses(url.searchParams.get('status'))
      const search = url.searchParams.get('search')?.trim().toLowerCase()
      const assignedToMe = url.searchParams.get('assignedToMe') === 'true'
      const fromDate = url.searchParams.get('fromDate')
      const toDate = url.searchParams.get('toDate')
      const sort = parseSort(url.searchParams.get('sort'))

      let rows = db.state.applications.filter((a) => canViewApplication(a, user))
      if (statuses.length) rows = rows.filter((a) => statuses.includes(a.status))
      if (search) {
        rows = rows.filter(
          (a) => a.applicationNo.toLowerCase().includes(search) || a.applicant.fullName.toLowerCase().includes(search),
        )
      }
      if (assignedToMe) rows = rows.filter((a) => a.assignedOpsId === user.id || a.assignedCreditId === user.id)
      if (fromDate) rows = rows.filter((a) => a.createdAt.slice(0, 10) >= fromDate)
      if (toDate) rows = rows.filter((a) => a.createdAt.slice(0, 10) <= toDate)
      rows = [...rows].sort((a, b) => (sort.key(a) > sort.key(b) ? 1 : sort.key(a) < sort.key(b) ? -1 : 0) * sort.dir)

      const { items, meta } = paginate(rows, page, pageSize)
      return okList(items.map(toSummary), meta)
    }),
  ),

  http.post(
    `${API}/applications`,
    handle(async ({ request }) => {
      const user = authenticate(request)
      authorize(user, 'CUSTOMER')
      const input = validate(createApplicationSchema, await readJson(request))

      const open = db.state.applications.find((a) => a.customerId === user.id && isOpen(a.status))
      if (open) {
        throw new HttpError(
          409,
          'ACTIVE_APPLICATION_EXISTS',
          `You already have an open application (${open.applicationNo}). You can apply again once it is closed.`,
        )
      }

      const app = db.transaction((draft) => {
        const now = new Date().toISOString()
        draft.applicationSeq += 1
        const record: ApplicationRecord = {
          id: newId(),
          applicationNo: `VC-${new Date().getFullYear()}-${String(draft.applicationSeq).padStart(6, '0')}`,
          customerId: user.id,
          status: 'SUBMITTED',
          version: 1,
          applicant: { ...input.applicant, address: { ...input.applicant.address, line2: input.applicant.address.line2 || null } },
          loan: input.loan,
          requestedDocuments: [],
          documentsRequestedAt: null,
          creditCheck: null,
          decision: null,
          assignedOpsId: null,
          assignedCreditId: null,
          createdAt: now,
          updatedAt: now,
        }
        draft.applications.push(record)
        draft.history.push({
          id: newId(),
          applicationId: record.id,
          action: 'SUBMIT',
          fromStatus: null,
          toStatus: 'SUBMITTED',
          actorId: user.id,
          remarks: null,
          createdAt: now,
        })
        return record
      })
      return ok(toDetail(app, user), 201)
    }),
  ),

  http.get(
    `${API}/applications/:id`,
    handle(({ request, params }) => {
      const user = authenticate(request)
      return ok(toDetail(findVisibleApplication(String(params.id), user), user))
    }),
  ),

  http.get(
    `${API}/applications/:id/history`,
    handle(({ request, params }) => {
      const user = authenticate(request)
      const app = findVisibleApplication(String(params.id), user)
      return ok(toTimeline(app.id))
    }),
  ),

  /**
   * Workflow transition. Check order follows docs/api-contract.md §3.2:
   * 401 → 404 → 403 → 409 transition → 409 version → 400 body → 422 guards → commit.
   */
  http.post(
    `${API}/applications/:id/actions/:action`,
    handle(async ({ request, params }) => {
      const user = authenticate(request)
      const app = findVisibleApplication(String(params.id), user)
      const action = parseAction(String(params.action))

      if (!isRoleAllowed(action, user.role)) throw errors.forbidden()

      const transition = getTransition(action)
      if (app.status !== transition.from) {
        throw new HttpError(
          409,
          'INVALID_TRANSITION',
          `This action is not allowed while the application is "${STATUS_LABEL[app.status]}"`,
        )
      }

      const body = (await readJson(request)) as { version?: unknown }
      if (typeof body.version === 'number' && body.version !== app.version) {
        throw new HttpError(409, 'VERSION_CONFLICT', 'This application was updated by someone else. Reload to see the latest changes.')
      }

      const input = validate(actionSchemas[action], body) as Parameters<typeof applyAction>[3]

      const guard = checkGuards(action, { app, user, documents: documentsOf(app.id), body: input })
      if (guard) throw new HttpError(422, 'GUARD_FAILED', guard.message, guard.details)

      const updated = db.transaction((draft) => applyAction(draft, app.id, action, input, user))
      return ok(toDetail(updated, user))
    }),
  ),
]
