import { prisma, type Tx } from '../../db.js'
import { WORKFLOW_ACTIONS, type ApplicationStatus, type DocumentType, type WorkflowAction } from '../../domain/enums.js'
import type { CreateApplicationInput } from '../../domain/schemas.js'
import { actionSchemas } from '../../domain/schemas.js'
import { checkGuards, getTransition, isOpen, isRoleAllowed, mockBureauScore, type Actor } from '../../domain/workflow.js'
import type { Prisma } from '../../generated/prisma/client.js'
import { errors, HttpError } from '../../http/errors.js'
import { isUuid, validate } from '../../http/helpers.js'
import { isUniqueViolation } from '../../prisma-errors.js'
import { detailInclude, toDocumentRecord, toRecord, type DetailRow } from './serializers.js'

const STATUS_LABEL: Record<ApplicationStatus, string> = {
  SUBMITTED: 'Submitted',
  UNDER_OPS_REVIEW: 'Under Operations Review',
  PENDING_DOCUMENTS: 'Pending Documents',
  UNDER_CREDIT_REVIEW: 'Under Credit Review',
  APPROVED: 'Approved',
  REJECTED: 'Rejected',
  READY_FOR_DISBURSEMENT: 'Ready for Disbursement',
}

const OPEN_STATUSES = (Object.keys(STATUS_LABEL) as ApplicationStatus[]).filter(isOpen)

/** Visibility rule (contract §5.2): customers see only their own applications. */
export function visibleWhere(user: Actor): Prisma.LoanApplicationWhereInput {
  return user.role === 'CUSTOMER' ? { customerId: user.id } : {}
}

/** Load an application the caller may see; otherwise 404, never revealing that it exists. */
export async function findVisibleApplication(id: unknown, user: Actor, db: Tx | typeof prisma = prisma): Promise<DetailRow> {
  if (!isUuid(id)) throw errors.notFound('Application')
  const row = await db.loanApplication.findFirst({ where: { id, ...visibleWhere(user) }, include: detailInclude })
  if (!row) throw errors.notFound('Application')
  return row
}

const activeExists = (applicationNo?: string) =>
  new HttpError(
    409,
    'ACTIVE_APPLICATION_EXISTS',
    applicationNo
      ? `You already have an open application (${applicationNo}). You can apply again once it is closed.`
      : 'You already have an open application. You can apply again once it is closed.',
  )

export async function createApplication(user: Actor, input: CreateApplicationInput): Promise<DetailRow> {
  const open = await prisma.loanApplication.findFirst({
    where: { customerId: user.id, status: { in: OPEN_STATUSES } },
    select: { applicationNo: true },
  })
  if (open) throw activeExists(open.applicationNo)

  const { applicant, loan } = input
  try {
    return await prisma.$transaction(async (tx) => {
      const [{ seq }] = await tx.$queryRaw<[{ seq: bigint }]>`SELECT nextval('application_no_seq') AS seq`
      const now = new Date()
      const created = await tx.loanApplication.create({
        data: {
          applicationNo: `VC-${now.getUTCFullYear()}-${String(seq).padStart(6, '0')}`,
          customerId: user.id,
          status: 'SUBMITTED',
          fullName: applicant.fullName,
          dateOfBirth: new Date(`${applicant.dateOfBirth}T00:00:00.000Z`),
          pan: applicant.pan,
          phone: applicant.phone,
          email: applicant.email,
          addressLine1: applicant.address.line1,
          addressLine2: applicant.address.line2 || null,
          city: applicant.address.city,
          state: applicant.address.state,
          pincode: applicant.address.pincode,
          employmentType: applicant.employmentType,
          employerName: applicant.employerName?.trim() || null,
          monthlyIncome: applicant.monthlyIncome,
          loanAmount: loan.amount,
          tenureMonths: loan.tenureMonths,
          purpose: loan.purpose,
          createdAt: now,
          updatedAt: now,
          history: { create: { action: 'SUBMIT', fromStatus: null, toStatus: 'SUBMITTED', actorId: user.id, createdAt: now } },
        },
        include: detailInclude,
      })
      return created
    })
  } catch (error) {
    // Two submissions racing past the check above: the partial unique index keeps one open application per customer
    if (isUniqueViolation(error, 'customer')) throw activeExists()
    throw error
  }
}

export function parseActionSlug(slug: string): WorkflowAction {
  const action = slug.toUpperCase().replace(/-/g, '_') as WorkflowAction
  if (!WORKFLOW_ACTIONS.includes(action)) throw errors.notFound('Action')
  return action
}

interface ActionInput {
  version: number
  remarks?: string
  requestedDocuments?: DocumentType[]
  sanctionedAmount?: number
  interestRate?: number
}

/**
 * Run a workflow action. Check order follows docs/api-contract.md §3.2:
 * 404 visibility → 403 role → 409 transition → 409 version → 400 body → 422 guards → commit.
 * The update is conditional on the version, so two people acting at once can't both win.
 */
export async function performAction(id: unknown, slug: string, user: Actor, body: unknown): Promise<DetailRow> {
  const row = await findVisibleApplication(id, user)
  const action = parseActionSlug(slug)

  if (!isRoleAllowed(action, user.role)) throw errors.forbidden()

  const transition = getTransition(action)
  if (row.status !== transition.from) {
    throw errors.invalidTransition(`This action is not allowed while the application is "${STATUS_LABEL[row.status]}"`)
  }

  const version = (body as { version?: unknown } | undefined)?.version
  if (typeof version === 'number' && version !== row.version) throw versionConflict()

  const input = validate(actionSchemas[action], body) as ActionInput

  const app = toRecord(row)
  const guard = checkGuards(action, { app, user, documents: row.documents.map(toDocumentRecord), body: input })
  if (guard) throw errors.guard(guard.message, guard.details)

  const now = new Date()
  const remarks = input.remarks?.trim() || null
  const data: Prisma.LoanApplicationUpdateManyMutationInput & Prisma.LoanApplicationUncheckedUpdateManyInput = {
    status: transition.to,
    version: { increment: 1 },
    updatedAt: now,
  }

  switch (action) {
    case 'START_OPS_REVIEW':
      data.assignedOpsId = user.id
      break
    case 'REQUEST_DOCUMENTS':
      data.requestedDocuments = input.requestedDocuments ?? []
      data.documentsRequestedAt = now
      break
    case 'RESUBMIT_DOCUMENTS':
      data.requestedDocuments = []
      break
    case 'FORWARD_TO_CREDIT':
      data.creditScore = mockBureauScore(app.applicant.pan)
      data.creditSource = 'MOCK_BUREAU'
      data.creditFetchedAt = now
      break
    case 'APPROVE':
    case 'REJECT':
      data.assignedCreditId = user.id
      data.decisionOutcome = action === 'APPROVE' ? 'APPROVED' : 'REJECTED'
      data.sanctionedAmount = action === 'APPROVE' ? (input.sanctionedAmount ?? null) : null
      data.interestRate = action === 'APPROVE' ? (input.interestRate ?? null) : null
      data.decisionRemarks = remarks
      data.decidedById = user.id
      data.decidedAt = now
      break
    case 'MARK_READY_FOR_DISBURSEMENT':
      break
  }

  return prisma.$transaction(async (tx) => {
    const { count } = await tx.loanApplication.updateMany({
      where: { id: row.id, version: row.version, status: transition.from },
      data,
    })
    if (count === 0) throw versionConflict()
    await tx.applicationStatusHistory.create({
      data: { applicationId: row.id, action, fromStatus: transition.from, toStatus: transition.to, actorId: user.id, remarks, createdAt: now },
    })
    return tx.loanApplication.findUniqueOrThrow({ where: { id: row.id }, include: detailInclude })
  })
}

function versionConflict() {
  return new HttpError(409, 'VERSION_CONFLICT', 'This application was updated by someone else. Reload to see the latest changes.')
}
