import { http } from 'msw'
import { createUserSchema, updateUserSchema } from '@/schemas'
import { APPLICATION_STATUSES, DASHBOARD_PERIODS, ROLES, type ApplicationStatus, type DashboardPeriod, type Role } from '@/types/enums'
import type { DashboardSummary } from '@/types/models'
import { db, newId } from '../server/db'
import { authenticate, authorize, errors, handle, HttpError, ok, okList, paginate, readJson, readPagination, validate } from '../server/http'
import { toUser } from '../server/serializers'
import type { UserRecord } from '../server/types'
import { canViewApplication } from '../server/workflow'
import { computeInsights } from '../server/insights'
import { API } from './base'

export const dashboardHandlers = [
  http.get(
    `${API}/dashboard/summary`,
    handle(({ request }) => {
      const user = authenticate(request)
      const period = new URL(request.url).searchParams.get('period') ?? '3M'
      if (!DASHBOARD_PERIODS.includes(period as DashboardPeriod)) {
        throw errors.validation([{ field: 'period', message: `period must be one of ${DASHBOARD_PERIODS.join(', ')}` }])
      }
      const scoped = db.state.applications.filter((a) => canViewApplication(a, user))

      const byStatus = Object.fromEntries(APPLICATION_STATUSES.map((s) => [s, 0])) as Record<ApplicationStatus, number>
      for (const app of scoped) byStatus[app.status] += 1

      const summary: DashboardSummary = {
        total: scoped.length,
        pendingReview: byStatus.SUBMITTED + byStatus.UNDER_OPS_REVIEW + byStatus.UNDER_CREDIT_REVIEW,
        awaitingDocuments: byStatus.PENDING_DOCUMENTS,
        approved: byStatus.APPROVED + byStatus.READY_FOR_DISBURSEMENT,
        rejected: byStatus.REJECTED,
        readyForDisbursement: byStatus.READY_FOR_DISBURSEMENT,
        byStatus,
        insights: computeInsights(scoped, period as DashboardPeriod, new Date()),
      }
      return ok(summary)
    }),
  ),
]

export const userHandlers = [
  http.get(
    `${API}/users`,
    handle(({ request }) => {
      const admin = authenticate(request)
      authorize(admin, 'ADMIN')
      const url = new URL(request.url)
      const { page, pageSize } = readPagination(url)
      const role = url.searchParams.get('role')
      const isActive = url.searchParams.get('isActive')
      const search = url.searchParams.get('search')?.trim().toLowerCase()

      if (role && !ROLES.includes(role as Role)) throw errors.validation([{ field: 'role', message: 'Unknown role' }])

      let rows: UserRecord[] = [...db.state.users]
      if (role) rows = rows.filter((u) => u.role === role)
      if (isActive === 'true' || isActive === 'false') rows = rows.filter((u) => String(u.isActive) === isActive)
      if (search) rows = rows.filter((u) => u.name.toLowerCase().includes(search) || u.email.includes(search))
      rows.sort((a, b) => b.createdAt.localeCompare(a.createdAt) || a.name.localeCompare(b.name))

      const { items, meta } = paginate(rows, page, pageSize)
      return okList(items.map(toUser), meta)
    }),
  ),

  http.post(
    `${API}/users`,
    handle(async ({ request }) => {
      const admin = authenticate(request)
      authorize(admin, 'ADMIN')
      const input = validate(createUserSchema, await readJson(request))
      if (db.state.users.some((u) => u.email === input.email)) {
        throw new HttpError(409, 'EMAIL_ALREADY_EXISTS', 'A user with this email already exists', [
          { field: 'email', message: 'Email is already in use' },
        ])
      }
      const user = db.transaction((draft) => {
        const record: UserRecord = { id: newId(), ...input, isActive: true, createdAt: new Date().toISOString() }
        draft.users.push(record)
        return record
      })
      return ok(toUser(user), 201)
    }),
  ),

  http.patch(
    `${API}/users/:id`,
    handle(async ({ request, params }) => {
      const admin = authenticate(request)
      authorize(admin, 'ADMIN')
      const target = db.state.users.find((u) => u.id === params.id)
      if (!target) throw errors.notFound('User')

      const input = validate(updateUserSchema, await readJson(request))

      if (target.id === admin.id && (input.isActive === false || (input.role && input.role !== admin.role))) {
        throw new HttpError(422, 'GUARD_FAILED', 'You cannot deactivate or change the role of your own account')
      }
      if (input.role && input.role !== target.role && (target.role === 'CUSTOMER' || input.role === 'CUSTOMER')) {
        throw new HttpError(422, 'GUARD_FAILED', 'Customer accounts cannot be converted to or from staff roles')
      }

      const updated = db.transaction((draft) => {
        const record = draft.users.find((u) => u.id === target.id)!
        Object.assign(record, input)
        return record
      })
      return ok(toUser(updated))
    }),
  ),
]
