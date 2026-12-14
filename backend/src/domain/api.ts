/** Envelopes and request payloads from docs/api-contract.md §1 and §5. */
import type {
  ApplicationStatus,
  DocumentType,
  ErrorCode,
  Role,
  StaffRole,
} from './enums.js'
import type { Applicant, LoanDetails, User } from './models.js'

export interface ApiResponse<T> {
  data: T
}

export interface PageMeta {
  page: number
  pageSize: number
  total: number
  totalPages: number
}

export interface Paginated<T> {
  data: T[]
  meta: PageMeta
}

export interface ApiErrorDetail {
  field: string
  message: string
}

export interface ApiErrorBody {
  error: {
    code: ErrorCode
    message: string
    details?: ApiErrorDetail[]
  }
}

/* ---------- Auth ---------- */

export interface LoginRequest {
  email: string
  password: string
}

export interface RegisterRequest {
  name: string
  email: string
  phone: string
  password: string
}

export interface AuthResult {
  token: string
  user: User
}

/* ---------- Applications ---------- */

export interface CreateApplicationRequest {
  applicant: Applicant
  loan: LoanDetails
}

export type ApplicationSortField = 'createdAt' | 'updatedAt' | 'loanAmount'
export type SortDirection = 'asc' | 'desc'

export interface ApplicationListQuery {
  page?: number
  pageSize?: number
  sort?: `${ApplicationSortField}:${SortDirection}`
  status?: ApplicationStatus[]
  search?: string
  assignedToMe?: boolean
  fromDate?: string
  toDate?: string
}

export interface WorkflowActionRequest {
  version: number
  remarks?: string
  requestedDocuments?: DocumentType[]
  sanctionedAmount?: number
  interestRate?: number
}

/* ---------- Documents ---------- */

export interface ReviewDocumentRequest {
  status: 'VERIFIED' | 'REJECTED'
  remarks?: string
}

/* ---------- Users ---------- */

export interface UserListQuery {
  page?: number
  pageSize?: number
  role?: Role
  isActive?: boolean
  search?: string
}

export interface CreateUserRequest {
  name: string
  email: string
  phone: string
  role: StaffRole
  password: string
}

export interface UpdateUserRequest {
  name?: string
  phone?: string
  role?: Role
  isActive?: boolean
}
