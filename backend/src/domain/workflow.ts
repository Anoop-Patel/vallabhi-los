/**
 * Loan application state machine — docs/api-contract.md §3.
 *
 * Pure functions with no I/O, shared word for word with the frontend mock API
 * (frontend/src/mocks/server/workflow.ts). Covered by tests/workflow.test.ts.
 */
import { MANDATORY_DOCUMENT_TYPES, type ApplicationStatus, type DocumentType, type Role, type WorkflowAction } from './enums.js'
import type { ApplicationRecord, DocumentRecord, UserRecord } from './records.js'

/** The only user fields the workflow rules look at. */
export type Actor = Pick<UserRecord, 'id' | 'role'>

const DOC_LABEL: Record<DocumentType, string> = {
  PAN_CARD: 'PAN card',
  AADHAAR_CARD: 'Aadhaar card',
  INCOME_PROOF: 'Income proof',
  BANK_STATEMENT: 'Bank statement',
  PHOTO: 'Photo',
  OTHER: 'Other document',
}
const docList = (types: readonly DocumentType[]) => types.map((t) => DOC_LABEL[t]).join(', ')

export interface Transition {
  action: WorkflowAction
  from: ApplicationStatus
  to: ApplicationStatus
  roles: readonly Role[]
}

export const TRANSITIONS: readonly Transition[] = [
  { action: 'START_OPS_REVIEW', from: 'SUBMITTED', to: 'UNDER_OPS_REVIEW', roles: ['OPS'] },
  { action: 'REQUEST_DOCUMENTS', from: 'UNDER_OPS_REVIEW', to: 'PENDING_DOCUMENTS', roles: ['OPS'] },
  { action: 'RESUBMIT_DOCUMENTS', from: 'PENDING_DOCUMENTS', to: 'UNDER_OPS_REVIEW', roles: ['CUSTOMER'] },
  { action: 'FORWARD_TO_CREDIT', from: 'UNDER_OPS_REVIEW', to: 'UNDER_CREDIT_REVIEW', roles: ['OPS'] },
  { action: 'APPROVE', from: 'UNDER_CREDIT_REVIEW', to: 'APPROVED', roles: ['CREDIT'] },
  { action: 'REJECT', from: 'UNDER_CREDIT_REVIEW', to: 'REJECTED', roles: ['CREDIT'] },
  { action: 'MARK_READY_FOR_DISBURSEMENT', from: 'APPROVED', to: 'READY_FOR_DISBURSEMENT', roles: ['CREDIT'] },
]

export const UPLOAD_ALLOWED_STATUSES: readonly ApplicationStatus[] = ['SUBMITTED', 'UNDER_OPS_REVIEW', 'PENDING_DOCUMENTS']

export function getTransition(action: WorkflowAction): Transition {
  const transition = TRANSITIONS.find((t) => t.action === action)
  if (!transition) throw new Error(`Unknown action ${action}`)
  return transition
}

export function isRoleAllowed(action: WorkflowAction, role: Role): boolean {
  return getTransition(action).roles.includes(role)
}

/**
 * Ownership / assignment rules that decide whether *this* user may act on
 * *this* application, beyond role and status.
 */
function isActorEligible(action: WorkflowAction, app: ApplicationRecord, user: Actor): boolean {
  switch (action) {
    case 'RESUBMIT_DOCUMENTS':
      return app.customerId === user.id
    case 'REQUEST_DOCUMENTS':
    case 'FORWARD_TO_CREDIT':
      return app.assignedOpsId === user.id
    default:
      return true
  }
}

/** Actions the user may trigger now. Drives the buttons the UI shows. */
export function getAvailableActions(app: ApplicationRecord, user: Actor): WorkflowAction[] {
  return TRANSITIONS.filter(
    (t) => t.from === app.status && t.roles.includes(user.role) && isActorEligible(t.action, app, user),
  ).map((t) => t.action)
}

/** Latest document of each type (customers may re-upload; older copies stay as history). */
export function latestDocumentsByType(documents: DocumentRecord[]): Map<DocumentType, DocumentRecord> {
  const latest = new Map<DocumentType, DocumentRecord>()
  for (const doc of documents) {
    const current = latest.get(doc.docType)
    if (!current || doc.uploadedAt > current.uploadedAt) latest.set(doc.docType, doc)
  }
  return latest
}

export interface GuardFailure {
  message: string
  details?: Array<{ field: string; message: string }>
}

export interface GuardContext {
  app: ApplicationRecord
  user: Actor
  documents: DocumentRecord[]
  body: { sanctionedAmount?: number }
}

/** Business rules checked after role/status/version. Returns null when the action may proceed. */
export function checkGuards(action: WorkflowAction, { app, user, documents, body }: GuardContext): GuardFailure | null {
  switch (action) {
    case 'REQUEST_DOCUMENTS':
    case 'FORWARD_TO_CREDIT': {
      if (app.assignedOpsId !== user.id) {
        return { message: 'This application is assigned to another operations executive' }
      }
      if (action === 'REQUEST_DOCUMENTS') return null

      const latest = latestDocumentsByType(documents)
      const notVerified = MANDATORY_DOCUMENT_TYPES.filter((type) => latest.get(type)?.status !== 'VERIFIED')
      if (notVerified.length) {
        return {
          message: 'All mandatory documents must be verified before forwarding to credit',
          details: [{ field: 'documents', message: `Not verified yet: ${docList(notVerified)}` }],
        }
      }
      return null
    }

    case 'RESUBMIT_DOCUMENTS': {
      if (app.customerId !== user.id) return { message: 'Only the applicant can resubmit documents' }
      const requestedAt = app.documentsRequestedAt ?? ''
      const missing = app.requestedDocuments.filter(
        (type) => !documents.some((d) => d.docType === type && d.uploadedAt > requestedAt),
      )
      if (missing.length) {
        return {
          message: 'Upload all requested documents before resubmitting',
          details: [{ field: 'documents', message: `Still needed: ${docList(missing)}` }],
        }
      }
      return null
    }

    case 'APPROVE': {
      if (body.sanctionedAmount !== undefined && body.sanctionedAmount > app.loan.amount) {
        return {
          message: 'Sanctioned amount cannot exceed the requested amount',
          details: [{ field: 'sanctionedAmount', message: `Must be at most ${app.loan.amount}` }],
        }
      }
      return null
    }

    default:
      return null
  }
}

export function canUploadDocuments(app: ApplicationRecord, user: Actor): boolean {
  return user.role === 'CUSTOMER' && app.customerId === user.id && UPLOAD_ALLOWED_STATUSES.includes(app.status)
}

export function canReviewDocuments(app: ApplicationRecord, user: Actor): boolean {
  return user.role === 'OPS' && app.status === 'UNDER_OPS_REVIEW' && app.assignedOpsId === user.id
}

export function canViewApplication(app: ApplicationRecord, user: Actor): boolean {
  return user.role !== 'CUSTOMER' || app.customerId === user.id
}

const OPEN_STATUSES: readonly ApplicationStatus[] = ['SUBMITTED', 'UNDER_OPS_REVIEW', 'PENDING_DOCUMENTS', 'UNDER_CREDIT_REVIEW', 'APPROVED']

export function isOpen(status: ApplicationStatus): boolean {
  return OPEN_STATUSES.includes(status)
}

/** Deterministic mock bureau score derived from the PAN, so it's stable across runs. */
export function mockBureauScore(pan: string): number {
  let hash = 0
  for (const char of pan) hash = (hash * 31 + char.charCodeAt(0)) >>> 0
  return 600 + (hash % 241) // 600–840: realistic range for applicants who reach credit
}
