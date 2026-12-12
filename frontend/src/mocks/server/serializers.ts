/**
 * Storage records → API response shapes (the backend's DTO layer).
 * Applies field-level visibility, e.g. customers never see the bureau score.
 */
import type {
  ApplicationDetail,
  ApplicationSummary,
  LoanDocument,
  TimelineEntry,
  User,
  UserRef,
} from '@/types/models'
import { db } from './db'
import type { ApplicationRecord, DocumentRecord, UserRecord } from './types'
import { canReviewDocuments, canUploadDocuments, getAvailableActions } from './workflow'

export function toUser(user: UserRecord): User {
  const { password: _password, ...rest } = user
  return rest
}

export function toUserRef(id: string | null): UserRef | null {
  if (!id) return null
  const user = db.state.users.find((u) => u.id === id)
  return user ? { id: user.id, name: user.name, role: user.role } : null
}

export function toDocument(doc: DocumentRecord): LoanDocument {
  return {
    id: doc.id,
    docType: doc.docType,
    fileName: doc.fileName,
    mimeType: doc.mimeType,
    sizeBytes: doc.sizeBytes,
    status: doc.status,
    remarks: doc.remarks,
    uploadedAt: doc.uploadedAt,
    verifiedBy: toUserRef(doc.verifiedById),
    verifiedAt: doc.verifiedAt,
  }
}

export function toSummary(app: ApplicationRecord): ApplicationSummary {
  return {
    id: app.id,
    applicationNo: app.applicationNo,
    applicantName: app.applicant.fullName,
    loanAmount: app.loan.amount,
    tenureMonths: app.loan.tenureMonths,
    purpose: app.loan.purpose,
    status: app.status,
    assignedOps: toUserRef(app.assignedOpsId),
    assignedCredit: toUserRef(app.assignedCreditId),
    createdAt: app.createdAt,
    updatedAt: app.updatedAt,
  }
}

export function toTimeline(applicationId: string): TimelineEntry[] {
  return db.state.history
    .filter((h) => h.applicationId === applicationId)
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
    .map((h) => ({
      id: h.id,
      action: h.action,
      fromStatus: h.fromStatus,
      toStatus: h.toStatus,
      actor: toUserRef(h.actorId) ?? { id: h.actorId, name: 'Unknown user', role: 'CUSTOMER' },
      remarks: h.remarks,
      createdAt: h.createdAt,
    }))
}

export function documentsOf(applicationId: string): DocumentRecord[] {
  return db.state.documents
    .filter((d) => d.applicationId === applicationId)
    .sort((a, b) => b.uploadedAt.localeCompare(a.uploadedAt))
}

export function toDetail(app: ApplicationRecord, viewer: UserRecord): ApplicationDetail {
  const isCustomer = viewer.role === 'CUSTOMER'
  return {
    id: app.id,
    applicationNo: app.applicationNo,
    status: app.status,
    version: app.version,
    applicant: app.applicant,
    loan: app.loan,
    requestedDocuments: app.requestedDocuments,
    documents: documentsOf(app.id).map(toDocument),
    creditCheck: isCustomer ? null : app.creditCheck,
    decision: app.decision
      ? {
          outcome: app.decision.outcome,
          sanctionedAmount: app.decision.sanctionedAmount,
          interestRate: app.decision.interestRate,
          remarks: app.decision.remarks,
          decidedBy: toUserRef(app.decision.decidedById)!,
          decidedAt: app.decision.decidedAt,
        }
      : null,
    assignedOps: toUserRef(app.assignedOpsId),
    assignedCredit: toUserRef(app.assignedCreditId),
    availableActions: getAvailableActions(app, viewer),
    permissions: {
      canUploadDocuments: canUploadDocuments(app, viewer),
      canReviewDocuments: canReviewDocuments(app, viewer),
    },
    timeline: toTimeline(app.id),
    createdAt: app.createdAt,
    updatedAt: app.updatedAt,
  }
}
