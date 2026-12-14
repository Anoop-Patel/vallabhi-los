/**
 * Database rows → contract shapes (docs/api-contract.md §4), plus the mapping
 * to domain records that the shared workflow rules operate on.
 */
import type { ApplicationDetail, ApplicationSummary, LoanDocument, TimelineEntry } from '../../domain/models.js'
import type { ApplicationRecord, DocumentRecord } from '../../domain/records.js'
import { canReviewDocuments, canUploadDocuments, getAvailableActions, type Actor } from '../../domain/workflow.js'
import type { Prisma } from '../../generated/prisma/client.js'
import { toUserRef, userRefSelect } from '../users/serializers.js'

const iso = (d: Date) => d.toISOString()
const isoOrNull = (d: Date | null) => (d ? d.toISOString() : null)

export const documentInclude = { verifiedBy: { select: userRefSelect } } as const satisfies Prisma.DocumentInclude

export const detailInclude = {
  assignedOps: { select: userRefSelect },
  assignedCredit: { select: userRefSelect },
  decidedBy: { select: userRefSelect },
  documents: { orderBy: { uploadedAt: 'desc' }, include: documentInclude },
  history: { orderBy: { createdAt: 'asc' }, include: { actor: { select: userRefSelect } } },
} as const satisfies Prisma.LoanApplicationInclude

export const summarySelect = {
  id: true,
  applicationNo: true,
  fullName: true,
  loanAmount: true,
  tenureMonths: true,
  purpose: true,
  status: true,
  createdAt: true,
  updatedAt: true,
  assignedOps: { select: userRefSelect },
  assignedCredit: { select: userRefSelect },
} as const satisfies Prisma.LoanApplicationSelect

type AppRow = Prisma.LoanApplicationGetPayload<object>
export type DetailRow = Prisma.LoanApplicationGetPayload<{ include: typeof detailInclude }>
type SummaryRow = Prisma.LoanApplicationGetPayload<{ select: typeof summarySelect }>
type DocumentRow = Prisma.DocumentGetPayload<{ include: typeof documentInclude }>

export function toDocumentRecord(row: Prisma.DocumentGetPayload<object>): DocumentRecord {
  return {
    id: row.id,
    applicationId: row.applicationId,
    docType: row.docType,
    fileName: row.fileName,
    mimeType: row.mimeType,
    sizeBytes: row.sizeBytes,
    status: row.status,
    remarks: row.remarks,
    uploadedAt: iso(row.uploadedAt),
    verifiedById: row.verifiedById,
    verifiedAt: isoOrNull(row.verifiedAt),
  }
}

/** Row → the domain record the workflow functions (shared with the frontend mock) understand. */
export function toRecord(row: AppRow): ApplicationRecord {
  return {
    id: row.id,
    applicationNo: row.applicationNo,
    customerId: row.customerId,
    status: row.status,
    version: row.version,
    applicant: {
      fullName: row.fullName,
      dateOfBirth: iso(row.dateOfBirth).slice(0, 10),
      pan: row.pan,
      phone: row.phone,
      email: row.email,
      address: {
        line1: row.addressLine1,
        line2: row.addressLine2,
        city: row.city,
        state: row.state,
        pincode: row.pincode,
      },
      employmentType: row.employmentType,
      employerName: row.employerName,
      monthlyIncome: row.monthlyIncome,
    },
    loan: { amount: row.loanAmount, tenureMonths: row.tenureMonths, purpose: row.purpose },
    requestedDocuments: row.requestedDocuments,
    documentsRequestedAt: isoOrNull(row.documentsRequestedAt),
    creditCheck:
      row.creditScore !== null && row.creditFetchedAt
        ? { score: row.creditScore, source: 'MOCK_BUREAU', fetchedAt: iso(row.creditFetchedAt) }
        : null,
    decision:
      row.decisionOutcome && row.decidedById && row.decidedAt
        ? {
            outcome: row.decisionOutcome,
            sanctionedAmount: row.sanctionedAmount,
            interestRate: row.interestRate === null ? null : Number(row.interestRate),
            remarks: row.decisionRemarks ?? '',
            decidedById: row.decidedById,
            decidedAt: iso(row.decidedAt),
          }
        : null,
    assignedOpsId: row.assignedOpsId,
    assignedCreditId: row.assignedCreditId,
    createdAt: iso(row.createdAt),
    updatedAt: iso(row.updatedAt),
  }
}

export function toDocument(row: DocumentRow): LoanDocument {
  return {
    id: row.id,
    docType: row.docType,
    fileName: row.fileName,
    mimeType: row.mimeType,
    sizeBytes: row.sizeBytes,
    status: row.status,
    remarks: row.remarks,
    uploadedAt: iso(row.uploadedAt),
    verifiedBy: toUserRef(row.verifiedBy),
    verifiedAt: isoOrNull(row.verifiedAt),
  }
}

export function toTimeline(rows: DetailRow['history']): TimelineEntry[] {
  return rows.map((h) => ({
    id: h.id,
    action: h.action,
    fromStatus: h.fromStatus,
    toStatus: h.toStatus,
    actor: toUserRef(h.actor),
    remarks: h.remarks,
    createdAt: iso(h.createdAt),
  }))
}

export function toSummary(row: SummaryRow): ApplicationSummary {
  return {
    id: row.id,
    applicationNo: row.applicationNo,
    applicantName: row.fullName,
    loanAmount: row.loanAmount,
    tenureMonths: row.tenureMonths,
    purpose: row.purpose,
    status: row.status,
    assignedOps: toUserRef(row.assignedOps),
    assignedCredit: toUserRef(row.assignedCredit),
    createdAt: iso(row.createdAt),
    updatedAt: iso(row.updatedAt),
  }
}

/** Full detail for one viewer: actions and permissions are computed for them; customers never see the bureau score. */
export function toDetail(row: DetailRow, viewer: Actor): ApplicationDetail {
  const record = toRecord(row)
  const isCustomer = viewer.role === 'CUSTOMER'
  return {
    id: record.id,
    applicationNo: record.applicationNo,
    status: record.status,
    version: record.version,
    applicant: record.applicant,
    loan: record.loan,
    requestedDocuments: record.requestedDocuments,
    documents: row.documents.map(toDocument),
    creditCheck: isCustomer ? null : record.creditCheck,
    decision:
      record.decision && row.decidedBy
        ? {
            outcome: record.decision.outcome,
            sanctionedAmount: record.decision.sanctionedAmount,
            interestRate: record.decision.interestRate,
            remarks: record.decision.remarks,
            decidedBy: toUserRef(row.decidedBy),
            decidedAt: record.decision.decidedAt,
          }
        : null,
    assignedOps: toUserRef(row.assignedOps),
    assignedCredit: toUserRef(row.assignedCredit),
    availableActions: getAvailableActions(record, viewer),
    permissions: {
      canUploadDocuments: canUploadDocuments(record, viewer),
      canReviewDocuments: canReviewDocuments(record, viewer),
    },
    timeline: toTimeline(row.history),
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
  }
}
