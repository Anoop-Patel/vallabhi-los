import { Router } from 'express'
import { prisma } from '../../db.js'
import { APPLICATION_STATUSES, type ApplicationStatus } from '../../domain/enums.js'
import { createApplicationSchema } from '../../domain/schemas.js'
import type { Prisma } from '../../generated/prisma/client.js'
import { errors } from '../../http/errors.js'
import { ok, okList, pageMeta, queryDate, queryString, readPagination, validate } from '../../http/helpers.js'
import { authorize, currentUser } from '../../middleware/auth.js'
import { createApplication, findVisibleApplication, performAction, visibleWhere } from './service.js'
import { summarySelect, toDetail, toSummary, toTimeline } from './serializers.js'

const SORT_FIELDS = ['createdAt', 'updatedAt', 'loanAmount'] as const
type SortField = (typeof SORT_FIELDS)[number]

function parseSort(value: string | undefined): Prisma.LoanApplicationOrderByWithRelationInput[] {
  const [field = 'createdAt', direction = 'desc'] = (value ?? 'createdAt:desc').split(':')
  if (!SORT_FIELDS.includes(field as SortField) || (direction !== 'asc' && direction !== 'desc')) {
    throw errors.validation([{ field: 'sort', message: 'Use createdAt|updatedAt|loanAmount with :asc or :desc' }])
  }
  // Tie-break on id so pages are stable when values repeat
  return [{ [field]: direction }, { id: direction }]
}

function parseStatuses(value: string | undefined): ApplicationStatus[] {
  if (!value) return []
  const statuses = value.split(',').map((s) => s.trim()).filter(Boolean)
  const invalid = statuses.filter((s) => !APPLICATION_STATUSES.includes(s as ApplicationStatus))
  if (invalid.length) throw errors.validation([{ field: 'status', message: `Unknown status: ${invalid.join(', ')}` }])
  return statuses as ApplicationStatus[]
}

const DAY_MS = 86_400_000

export const applicationRouter = Router()

applicationRouter.get('/', async (req, res) => {
  const user = currentUser(req)
  const { page, pageSize, skip, take } = readPagination(req.query)
  const statuses = parseStatuses(queryString(req.query, 'status'))
  const search = queryString(req.query, 'search')
  const assignedToMe = queryString(req.query, 'assignedToMe') === 'true'
  const fromDate = queryDate(req.query, 'fromDate')
  const toDate = queryDate(req.query, 'toDate')
  const orderBy = parseSort(queryString(req.query, 'sort'))

  const where: Prisma.LoanApplicationWhereInput = {
    ...visibleWhere(user),
    ...(statuses.length && { status: { in: statuses } }),
    ...(search && {
      OR: [
        { applicationNo: { contains: search, mode: 'insensitive' } },
        { fullName: { contains: search, mode: 'insensitive' } },
      ],
    }),
    ...(assignedToMe && { AND: [{ OR: [{ assignedOpsId: user.id }, { assignedCreditId: user.id }] }] }),
    ...((fromDate || toDate) && {
      createdAt: {
        ...(fromDate && { gte: fromDate }),
        // toDate is inclusive: everything before the next midnight
        ...(toDate && { lt: new Date(toDate.getTime() + DAY_MS) }),
      },
    }),
  }

  const [rows, total] = await Promise.all([
    prisma.loanApplication.findMany({ where, orderBy, skip, take, select: summarySelect }),
    prisma.loanApplication.count({ where }),
  ])
  okList(res, rows.map(toSummary), pageMeta(page, pageSize, total))
})

applicationRouter.post('/', authorize('CUSTOMER'), async (req, res) => {
  const user = currentUser(req)
  const input = validate(createApplicationSchema, req.body)
  const row = await createApplication(user, input)
  ok(res, toDetail(row, user), 201)
})

applicationRouter.get('/:id', async (req, res) => {
  const user = currentUser(req)
  ok(res, toDetail(await findVisibleApplication(req.params.id, user), user))
})

applicationRouter.get('/:id/history', async (req, res) => {
  const user = currentUser(req)
  const row = await findVisibleApplication(req.params.id, user)
  ok(res, toTimeline(row.history))
})

applicationRouter.post('/:id/actions/:action', async (req, res) => {
  const user = currentUser(req)
  const row = await performAction(req.params.id, req.params.action, user, req.body)
  ok(res, toDetail(row, user))
})
