import { Router } from 'express'
import { prisma } from '../../db.js'
import { APPLICATION_STATUSES, DASHBOARD_PERIODS, type ApplicationStatus, type DashboardPeriod } from '../../domain/enums.js'
import { bucketsFor, computeInsights, type InsightRow } from '../../domain/insights.js'
import type { DashboardSummary } from '../../domain/models.js'
import { errors } from '../../http/errors.js'
import { ok, queryString } from '../../http/helpers.js'
import { currentUser } from '../../middleware/auth.js'
import { visibleWhere } from '../applications/service.js'

export const dashboardRouter = Router()

dashboardRouter.get('/summary', async (req, res) => {
  const user = currentUser(req)
  const period = queryString(req.query, 'period') ?? '3M'
  if (!DASHBOARD_PERIODS.includes(period as DashboardPeriod)) {
    throw errors.validation([{ field: 'period', message: `period must be one of ${DASHBOARD_PERIODS.join(', ')}` }])
  }

  const scope = visibleWhere(user)
  const now = new Date()
  const { buckets } = bucketsFor(period as DashboardPeriod, now)
  // The current window plus the equally long one before it (for trends)
  const since = new Date(2 * buckets[0]!.start - now.getTime())

  const [grouped, rows] = await Promise.all([
    prisma.loanApplication.groupBy({ by: ['status'], where: scope, _count: { _all: true } }),
    prisma.loanApplication.findMany({
      where: { ...scope, OR: [{ createdAt: { gte: since } }, { decidedAt: { gte: since } }] },
      select: { createdAt: true, decisionOutcome: true, sanctionedAmount: true, decidedAt: true },
    }),
  ])

  const byStatus = Object.fromEntries(APPLICATION_STATUSES.map((s) => [s, 0])) as Record<ApplicationStatus, number>
  for (const g of grouped) byStatus[g.status] = g._count._all

  const insightRows: InsightRow[] = rows.map((r) => ({
    createdAt: r.createdAt.toISOString(),
    decision:
      r.decisionOutcome && r.decidedAt
        ? { outcome: r.decisionOutcome, sanctionedAmount: r.sanctionedAmount, decidedAt: r.decidedAt.toISOString() }
        : null,
  }))

  const summary: DashboardSummary = {
    total: Object.values(byStatus).reduce((a, b) => a + b, 0),
    pendingReview: byStatus.SUBMITTED + byStatus.UNDER_OPS_REVIEW + byStatus.UNDER_CREDIT_REVIEW,
    awaitingDocuments: byStatus.PENDING_DOCUMENTS,
    approved: byStatus.APPROVED + byStatus.READY_FOR_DISBURSEMENT,
    rejected: byStatus.REJECTED,
    readyForDisbursement: byStatus.READY_FOR_DISBURSEMENT,
    byStatus,
    insights: computeInsights(insightRows, period as DashboardPeriod, now),
  }
  ok(res, summary)
})
