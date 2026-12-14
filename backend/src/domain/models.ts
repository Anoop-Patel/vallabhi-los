/** Resource shapes from docs/api-contract.md §4. */
import type {
  ApplicationStatus,
  DashboardPeriod,
  DocumentStatus,
  DocumentType,
  EmploymentType,
  LoanPurpose,
  Role,
  TimelineAction,
  WorkflowAction,
} from './enums.js'

export interface User {
  id: string
  name: string
  email: string
  phone: string
  role: Role
  isActive: boolean
  createdAt: string
}

export interface UserRef {
  id: string
  name: string
  role: Role
}

export interface Address {
  line1: string
  line2?: string | null
  city: string
  state: string
  pincode: string
}

export interface Applicant {
  fullName: string
  /** YYYY-MM-DD */
  dateOfBirth: string
  pan: string
  phone: string
  email: string
  address: Address
  employmentType: EmploymentType
  employerName?: string | null
  monthlyIncome: number
}

export interface LoanDetails {
  amount: number
  tenureMonths: number
  purpose: LoanPurpose
}

export interface LoanDocument {
  id: string
  docType: DocumentType
  fileName: string
  mimeType: string
  sizeBytes: number
  status: DocumentStatus
  remarks: string | null
  uploadedAt: string
  verifiedBy: UserRef | null
  verifiedAt: string | null
}

export interface CreditCheck {
  score: number
  source: 'MOCK_BUREAU'
  fetchedAt: string
}

export interface CreditDecision {
  outcome: 'APPROVED' | 'REJECTED'
  sanctionedAmount: number | null
  interestRate: number | null
  remarks: string
  decidedBy: UserRef
  decidedAt: string
}

export interface TimelineEntry {
  id: string
  action: TimelineAction
  fromStatus: ApplicationStatus | null
  toStatus: ApplicationStatus
  actor: UserRef
  remarks: string | null
  createdAt: string
}

export interface ApplicationPermissions {
  canUploadDocuments: boolean
  canReviewDocuments: boolean
}

export interface ApplicationSummary {
  id: string
  applicationNo: string
  applicantName: string
  loanAmount: number
  tenureMonths: number
  purpose: LoanPurpose
  status: ApplicationStatus
  assignedOps: UserRef | null
  assignedCredit: UserRef | null
  createdAt: string
  updatedAt: string
}

export interface ApplicationDetail {
  id: string
  applicationNo: string
  status: ApplicationStatus
  version: number
  applicant: Applicant
  loan: LoanDetails
  requestedDocuments: DocumentType[]
  documents: LoanDocument[]
  creditCheck: CreditCheck | null
  decision: CreditDecision | null
  assignedOps: UserRef | null
  assignedCredit: UserRef | null
  availableActions: WorkflowAction[]
  permissions: ApplicationPermissions
  timeline: TimelineEntry[]
  createdAt: string
  updatedAt: string
}

export interface DashboardSummary {
  total: number
  pendingReview: number
  awaitingDocuments: number
  approved: number
  rejected: number
  readyForDisbursement: number
  byStatus: Record<ApplicationStatus, number>
  insights: DashboardInsights
}

/** A metric for the selected period and the equally long period before it. */
export interface MetricComparison {
  current: number
  previous: number
}

export interface DashboardSeriesPoint {
  /** ISO date the bucket starts on. */
  periodStart: string
  submitted: number
  approved: number
  rejected: number
}

export interface DashboardInsights {
  period: DashboardPeriod
  granularity: 'week' | 'month'
  /** Applications created in the window. */
  submitted: MetricComparison
  /** Sum of sanctioned amounts for approvals decided in the window (INR). */
  sanctionedAmount: MetricComparison
  /** Approvals ÷ decisions in the window, 0–100. */
  approvalRate: MetricComparison
  /** Mean days from submission to credit decision, for decisions in the window. */
  avgTurnaroundDays: MetricComparison
  series: DashboardSeriesPoint[]
}
