import { describe, expect, it } from 'vitest'
import { actionSchemas, createApplicationSchema } from '../src/domain/schemas.js'
import { APPLICATION_STATUSES, WORKFLOW_ACTIONS, type ApplicationStatus, type Role } from '../src/domain/enums.js'
import { buildSeed, HISTORY_SIZE } from '../prisma/seed-data.js'
import type { ApplicationRecord, DocumentRecord, UserRecord } from '../src/domain/records.js'
import {
  canReviewDocuments,
  canUploadDocuments,
  canViewApplication,
  checkGuards,
  getAvailableActions,
  getTransition,
  isRoleAllowed,
  TRANSITIONS,
} from '../src/domain/workflow.js'

const user = (id: string, role: Role): UserRecord => ({
  id,
  role,
  name: id,
  email: `${id}@x.in`,
  phone: '9000000000',
  isActive: true,
  password: 'x',
  createdAt: '2026-01-01T00:00:00.000Z',
})

const customer = user('cust', 'CUSTOMER')
const otherCustomer = user('cust2', 'CUSTOMER')
const ops = user('ops', 'OPS')
const otherOps = user('ops2', 'OPS')
const credit = user('credit', 'CREDIT')
const admin = user('admin', 'ADMIN')

function app(status: ApplicationStatus, overrides: Partial<ApplicationRecord> = {}): ApplicationRecord {
  return {
    id: 'app-1',
    applicationNo: 'VC-2026-000001',
    customerId: customer.id,
    status,
    version: 1,
    applicant: {
      fullName: 'Test',
      dateOfBirth: '1990-01-01',
      pan: 'ABCDE1234F',
      phone: '9876543210',
      email: 't@x.in',
      address: { line1: 'a', city: 'b', state: 'c', pincode: '452001' },
      employmentType: 'SALARIED',
      employerName: 'Acme',
      monthlyIncome: 50000,
    },
    loan: { amount: 500000, tenureMonths: 36, purpose: 'PERSONAL' },
    requestedDocuments: [],
    documentsRequestedAt: null,
    creditCheck: null,
    decision: null,
    assignedOpsId: ops.id,
    assignedCreditId: null,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    ...overrides,
  }
}

function doc(docType: DocumentRecord['docType'], status: DocumentRecord['status'], uploadedAt = '2026-01-02T00:00:00.000Z'): DocumentRecord {
  return {
    id: `${docType}-${uploadedAt}`,
    applicationId: 'app-1',
    docType,
    fileName: 'f.pdf',
    mimeType: 'application/pdf',
    sizeBytes: 1,
    status,
    remarks: null,
    uploadedAt,
    verifiedById: null,
    verifiedAt: null,
  }
}

const ALL_VERIFIED = (['PAN_CARD', 'AADHAAR_CARD', 'INCOME_PROOF', 'BANK_STATEMENT'] as const).map((t) => doc(t, 'VERIFIED'))

describe('transition table', () => {
  it('defines exactly one transition per action', () => {
    expect(TRANSITIONS.map((t) => t.action).sort()).toEqual([...WORKFLOW_ACTIONS].sort())
  })

  it('never leaves a terminal status', () => {
    for (const terminal of ['REJECTED', 'READY_FOR_DISBURSEMENT'] as const) {
      expect(TRANSITIONS.filter((t) => t.from === terminal)).toEqual([])
    }
  })

  it('makes every status reachable from SUBMITTED', () => {
    const reached = new Set<ApplicationStatus>(['SUBMITTED'])
    let grew = true
    while (grew) {
      grew = false
      for (const t of TRANSITIONS) {
        if (reached.has(t.from) && !reached.has(t.to)) {
          reached.add(t.to)
          grew = true
        }
      }
    }
    expect([...reached].sort()).toEqual([...APPLICATION_STATUSES].sort())
  })

  it('lets only credit managers approve or reject', () => {
    for (const role of ['CUSTOMER', 'OPS', 'ADMIN'] as const) {
      expect(isRoleAllowed('APPROVE', role)).toBe(false)
      expect(isRoleAllowed('REJECT', role)).toBe(false)
    }
    expect(isRoleAllowed('APPROVE', 'CREDIT')).toBe(true)
  })

  it('gives admins no workflow actions (separation of duties)', () => {
    for (const action of WORKFLOW_ACTIONS) expect(isRoleAllowed(action, 'ADMIN')).toBe(false)
  })
})

describe('available actions', () => {
  it('offers START_OPS_REVIEW to any OPS user on a new application', () => {
    expect(getAvailableActions(app('SUBMITTED', { assignedOpsId: null }), otherOps)).toEqual(['START_OPS_REVIEW'])
  })

  it('offers review actions only to the assigned OPS user', () => {
    expect(getAvailableActions(app('UNDER_OPS_REVIEW'), ops)).toEqual(['REQUEST_DOCUMENTS', 'FORWARD_TO_CREDIT'])
    expect(getAvailableActions(app('UNDER_OPS_REVIEW'), otherOps)).toEqual([])
  })

  it('lets only the owning customer resubmit documents', () => {
    expect(getAvailableActions(app('PENDING_DOCUMENTS'), customer)).toEqual(['RESUBMIT_DOCUMENTS'])
    expect(getAvailableActions(app('PENDING_DOCUMENTS'), otherCustomer)).toEqual([])
  })

  it('offers credit actions to credit managers only', () => {
    expect(getAvailableActions(app('UNDER_CREDIT_REVIEW'), credit)).toEqual(['APPROVE', 'REJECT'])
    expect(getAvailableActions(app('UNDER_CREDIT_REVIEW'), ops)).toEqual([])
    expect(getAvailableActions(app('APPROVED'), credit)).toEqual(['MARK_READY_FOR_DISBURSEMENT'])
  })

  it('offers nothing on terminal statuses', () => {
    for (const u of [customer, ops, credit, admin]) {
      expect(getAvailableActions(app('REJECTED'), u)).toEqual([])
      expect(getAvailableActions(app('READY_FOR_DISBURSEMENT'), u)).toEqual([])
    }
  })
})

describe('guards', () => {
  it('blocks forwarding to credit until every mandatory document is verified', () => {
    const partial = [...ALL_VERIFIED.slice(0, 3), doc('BANK_STATEMENT', 'UPLOADED')]
    const failure = checkGuards('FORWARD_TO_CREDIT', { app: app('UNDER_OPS_REVIEW'), user: ops, documents: partial, body: {} })
    expect(failure?.details?.[0]?.message).toContain('Bank statement')
    expect(checkGuards('FORWARD_TO_CREDIT', { app: app('UNDER_OPS_REVIEW'), user: ops, documents: ALL_VERIFIED, body: {} })).toBeNull()
  })

  it('uses the latest upload of each type', () => {
    const docs = [...ALL_VERIFIED.slice(0, 3), doc('BANK_STATEMENT', 'VERIFIED', '2026-01-01T00:00:00.000Z'), doc('BANK_STATEMENT', 'UPLOADED', '2026-01-05T00:00:00.000Z')]
    expect(checkGuards('FORWARD_TO_CREDIT', { app: app('UNDER_OPS_REVIEW'), user: ops, documents: docs, body: {} })).not.toBeNull()
  })

  it('requires requested documents to be re-uploaded after the request', () => {
    const pending = app('PENDING_DOCUMENTS', { requestedDocuments: ['BANK_STATEMENT'], documentsRequestedAt: '2026-01-03T00:00:00.000Z' })
    const before = [doc('BANK_STATEMENT', 'REJECTED', '2026-01-02T00:00:00.000Z')]
    expect(checkGuards('RESUBMIT_DOCUMENTS', { app: pending, user: customer, documents: before, body: {} })).not.toBeNull()
    const after = [...before, doc('BANK_STATEMENT', 'UPLOADED', '2026-01-04T00:00:00.000Z')]
    expect(checkGuards('RESUBMIT_DOCUMENTS', { app: pending, user: customer, documents: after, body: {} })).toBeNull()
  })

  it('does not allow sanctioning more than was requested', () => {
    const failure = checkGuards('APPROVE', { app: app('UNDER_CREDIT_REVIEW'), user: credit, documents: [], body: { sanctionedAmount: 600000 } })
    expect(failure?.message).toMatch(/cannot exceed/)
  })
})

describe('visibility and document permissions', () => {
  it('hides other customers’ applications', () => {
    expect(canViewApplication(app('SUBMITTED'), customer)).toBe(true)
    expect(canViewApplication(app('SUBMITTED'), otherCustomer)).toBe(false)
    expect(canViewApplication(app('SUBMITTED'), admin)).toBe(true)
  })

  it('allows uploads only by the owner in early statuses', () => {
    expect(canUploadDocuments(app('PENDING_DOCUMENTS'), customer)).toBe(true)
    expect(canUploadDocuments(app('UNDER_CREDIT_REVIEW'), customer)).toBe(false)
    expect(canUploadDocuments(app('PENDING_DOCUMENTS'), otherCustomer)).toBe(false)
  })

  it('allows document review only by the assigned OPS user during ops review', () => {
    expect(canReviewDocuments(app('UNDER_OPS_REVIEW'), ops)).toBe(true)
    expect(canReviewDocuments(app('UNDER_OPS_REVIEW'), otherOps)).toBe(false)
    expect(canReviewDocuments(app('SUBMITTED'), ops)).toBe(false)
  })
})

describe('validation schemas', () => {
  it('requires remarks of at least 10 characters to reject', () => {
    expect(actionSchemas.REJECT.safeParse({ version: 1, remarks: 'too short' }).success).toBe(false)
    expect(actionSchemas.REJECT.safeParse({ version: 1, remarks: 'Income does not support EMI' }).success).toBe(true)
  })

  it('rejects an out-of-range loan and a malformed PAN', () => {
    const result = createApplicationSchema.safeParse({
      applicant: { ...app('SUBMITTED').applicant, pan: 'ABC123' },
      loan: { amount: 100, tenureMonths: 36, purpose: 'PERSONAL' },
    })
    expect(result.success).toBe(false)
    const fields = result.error!.issues.map((i) => i.path.join('.'))
    expect(fields).toContain('applicant.pan')
    expect(fields).toContain('loan.amount')
  })

  it('requires an employer name for salaried applicants', () => {
    const result = createApplicationSchema.safeParse({
      applicant: { ...app('SUBMITTED').applicant, employerName: '' },
      loan: { amount: 100000, tenureMonths: 12, purpose: 'PERSONAL' },
    })
    expect(result.error?.issues.map((i) => i.path.join('.'))).toEqual(['applicant.employerName'])
  })
})

describe('seed data', () => {
  const seed = buildSeed(new Date('2026-12-12T12:00:00Z'))

  it('covers every status', () => {
    const statuses = new Set(seed.applications.map((a) => a.status))
    for (const status of APPLICATION_STATUSES) expect(statuses.has(status)).toBe(true)
  })

  it('has a history that replays to the current status and version', () => {
    for (const application of seed.applications) {
      const history = seed.history.filter((h) => h.applicationId === application.id).sort((a, b) => a.createdAt.localeCompare(b.createdAt))
      expect(history[0]?.action).toBe('SUBMIT')
      expect(history.at(-1)?.toStatus).toBe(application.status)
      expect(application.version).toBe(history.length)
      for (const entry of history.slice(1)) {
        expect(entry.action).not.toBe('SUBMIT')
        if (entry.action !== 'SUBMIT') expect(getTransition(entry.action).to).toBe(entry.toStatus)
      }
    }
  })

  it('includes a year of closed history for the dashboard trends', () => {
    const now = new Date('2026-12-12T12:00:00Z').getTime()
    const old = seed.applications.filter((a) => now - new Date(a.createdAt).getTime() > 24 * 86_400_000)
    expect(old.length).toBeGreaterThanOrEqual(HISTORY_SIZE)
    const decided = old.filter((a) => a.decision)
    const approved = decided.filter((a) => a.decision?.outcome === 'APPROVED').length
    expect(approved / decided.length).toBeGreaterThan(0.5)
    expect(approved / decided.length).toBeLessThan(0.9)
  })

  it('has unique application numbers and customer emails', () => {
    const emails = seed.users.map((u) => u.email)
    expect(new Set(emails).size).toBe(emails.length)
    const numbers = seed.applications.map((a) => a.applicationNo)
    expect(new Set(numbers).size).toBe(numbers.length)
  })
})
