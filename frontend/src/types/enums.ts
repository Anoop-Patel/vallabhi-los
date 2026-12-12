/**
 * Enums from docs/api-contract.md §2.
 * Defined as const tuples so they work both as TypeScript types and as runtime
 * values (Zod schemas, select options, iteration).
 */

export const ROLES = ['CUSTOMER', 'OPS', 'CREDIT', 'ADMIN'] as const
export type Role = (typeof ROLES)[number]

export const STAFF_ROLES = ['OPS', 'CREDIT', 'ADMIN'] as const satisfies readonly Role[]
export type StaffRole = (typeof STAFF_ROLES)[number]

export const APPLICATION_STATUSES = [
  'SUBMITTED',
  'UNDER_OPS_REVIEW',
  'PENDING_DOCUMENTS',
  'UNDER_CREDIT_REVIEW',
  'APPROVED',
  'REJECTED',
  'READY_FOR_DISBURSEMENT',
] as const
export type ApplicationStatus = (typeof APPLICATION_STATUSES)[number]

export const TERMINAL_STATUSES = ['REJECTED', 'READY_FOR_DISBURSEMENT'] as const satisfies readonly ApplicationStatus[]

export const WORKFLOW_ACTIONS = [
  'START_OPS_REVIEW',
  'REQUEST_DOCUMENTS',
  'RESUBMIT_DOCUMENTS',
  'FORWARD_TO_CREDIT',
  'APPROVE',
  'REJECT',
  'MARK_READY_FOR_DISBURSEMENT',
] as const
export type WorkflowAction = (typeof WORKFLOW_ACTIONS)[number]

/** Timeline entries also record the creation event. */
export type TimelineAction = WorkflowAction | 'SUBMIT'

export const DOCUMENT_TYPES = [
  'PAN_CARD',
  'AADHAAR_CARD',
  'INCOME_PROOF',
  'BANK_STATEMENT',
  'PHOTO',
  'OTHER',
] as const
export type DocumentType = (typeof DOCUMENT_TYPES)[number]

export const MANDATORY_DOCUMENT_TYPES = [
  'PAN_CARD',
  'AADHAAR_CARD',
  'INCOME_PROOF',
  'BANK_STATEMENT',
] as const satisfies readonly DocumentType[]

export const DOCUMENT_STATUSES = ['UPLOADED', 'VERIFIED', 'REJECTED'] as const
export type DocumentStatus = (typeof DOCUMENT_STATUSES)[number]

export const EMPLOYMENT_TYPES = ['SALARIED', 'SELF_EMPLOYED'] as const
export type EmploymentType = (typeof EMPLOYMENT_TYPES)[number]

export const LOAN_PURPOSES = [
  'PERSONAL',
  'EDUCATION',
  'MEDICAL',
  'HOME_RENOVATION',
  'BUSINESS',
  'OTHER',
] as const
export type LoanPurpose = (typeof LOAN_PURPOSES)[number]

export const ERROR_CODES = [
  'VALIDATION_ERROR',
  'UNAUTHENTICATED',
  'INVALID_CREDENTIALS',
  'FORBIDDEN',
  'ACCOUNT_DISABLED',
  'NOT_FOUND',
  'EMAIL_ALREADY_EXISTS',
  'ACTIVE_APPLICATION_EXISTS',
  'INVALID_TRANSITION',
  'VERSION_CONFLICT',
  'FILE_TOO_LARGE',
  'UNSUPPORTED_FILE_TYPE',
  'GUARD_FAILED',
  'TOO_MANY_REQUESTS',
  'INTERNAL_ERROR',
] as const
export type ErrorCode = (typeof ERROR_CODES)[number]

/** Dashboard analytics window. Weekly buckets for 1M/3M, monthly for 6M/1Y. */
export const DASHBOARD_PERIODS = ['1M', '3M', '6M', '1Y'] as const
export type DashboardPeriod = (typeof DASHBOARD_PERIODS)[number]
