/**
 * Domain records shared with the frontend mock API. The backend maps database
 * rows to these shapes so the workflow rules work on one representation
 * (users, loan_applications, documents, application_status_history).
 */
import type {
  ApplicationStatus,
  DocumentStatus,
  DocumentType,
  Role,
  TimelineAction,
} from './enums.js'
import type { Applicant, CreditCheck, LoanDetails } from './models.js'

export interface UserRecord {
  id: string
  name: string
  email: string
  phone: string
  role: Role
  isActive: boolean
  /** Seed only: plain password, hashed with bcrypt before it is stored. */
  password: string
  createdAt: string
}

export interface DecisionRecord {
  outcome: 'APPROVED' | 'REJECTED'
  sanctionedAmount: number | null
  interestRate: number | null
  remarks: string
  decidedById: string
  decidedAt: string
}

export interface ApplicationRecord {
  id: string
  applicationNo: string
  customerId: string
  status: ApplicationStatus
  version: number
  applicant: Applicant
  loan: LoanDetails
  requestedDocuments: DocumentType[]
  /** When ops last requested documents; uploads after this satisfy the request. */
  documentsRequestedAt: string | null
  creditCheck: CreditCheck | null
  decision: DecisionRecord | null
  assignedOpsId: string | null
  assignedCreditId: string | null
  createdAt: string
  updatedAt: string
}

export interface DocumentRecord {
  id: string
  applicationId: string
  docType: DocumentType
  fileName: string
  mimeType: string
  sizeBytes: number
  status: DocumentStatus
  remarks: string | null
  uploadedAt: string
  verifiedById: string | null
  verifiedAt: string | null
}

export interface HistoryRecord {
  id: string
  applicationId: string
  action: TimelineAction
  fromStatus: ApplicationStatus | null
  toStatus: ApplicationStatus
  actorId: string
  remarks: string | null
  createdAt: string
}

export interface DbState {
  users: UserRecord[]
  applications: ApplicationRecord[]
  documents: DocumentRecord[]
  history: HistoryRecord[]
  /** Last used application number sequence. */
  applicationSeq: number
}
