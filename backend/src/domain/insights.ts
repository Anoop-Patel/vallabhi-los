import type { DashboardPeriod } from './enums.js'
import type { DashboardInsights, DashboardSeriesPoint } from './models.js'
import type { ApplicationRecord, DecisionRecord } from './records.js'

/** The fields the analytics need from each application. */
export type InsightRow = Pick<ApplicationRecord, 'createdAt'> & {
  decision: Pick<DecisionRecord, 'outcome' | 'sanctionedAmount' | 'decidedAt'> | null
}

const DAY = 86_400_000

interface Bucket {
  start: number
  end: number
}

/** Buckets for a period, oldest first; the last one ends now. */
export function bucketsFor(period: DashboardPeriod, now: Date): { granularity: 'week' | 'month'; buckets: Bucket[] } {
  const nowMs = now.getTime()
  if (period === '1M' || period === '3M') {
    const count = period === '1M' ? 5 : 13
    const buckets = Array.from({ length: count }, (_, i) => {
      const end = nowMs - (count - 1 - i) * 7 * DAY
      return { start: end - 7 * DAY, end }
    })
    return { granularity: 'week', buckets }
  }
  const count = period === '6M' ? 6 : 12
  const buckets = Array.from({ length: count }, (_, i) => {
    const offset = count - 1 - i
    const start = new Date(now.getFullYear(), now.getMonth() - offset, 1).getTime()
    const end = offset === 0 ? nowMs : new Date(now.getFullYear(), now.getMonth() - offset + 1, 1).getTime()
    return { start, end }
  })
  return { granularity: 'month', buckets }
}

const ms = (iso: string) => new Date(iso).getTime()
const within = (t: number, from: number, to: number) => t >= from && t < to

function windowMetrics(apps: InsightRow[], from: number, to: number) {
  const submitted = apps.filter((a) => within(ms(a.createdAt), from, to)).length
  const decided = apps.filter((a) => a.decision && within(ms(a.decision.decidedAt), from, to))
  const approved = decided.filter((a) => a.decision!.outcome === 'APPROVED')
  const sanctionedAmount = approved.reduce((sum, a) => sum + (a.decision!.sanctionedAmount ?? 0), 0)
  const approvalRate = decided.length ? Math.round((approved.length / decided.length) * 1000) / 10 : 0
  const turnaround = decided.length
    ? Math.round((decided.reduce((sum, a) => sum + (ms(a.decision!.decidedAt) - ms(a.createdAt)), 0) / decided.length / DAY) * 10) / 10
    : 0
  return { submitted, sanctionedAmount, approvalRate, turnaround }
}

/** Analytics for `GET /dashboard/summary?period=` (contract §5.6). The caller scopes `apps` by visibility. */
export function computeInsights(apps: InsightRow[], period: DashboardPeriod, now: Date): DashboardInsights {
  const { granularity, buckets } = bucketsFor(period, now)
  const from = buckets[0]!.start
  const to = now.getTime() + 1
  const span = to - from
  const current = windowMetrics(apps, from, to)
  const previous = windowMetrics(apps, from - span, from)

  const series: DashboardSeriesPoint[] = buckets.map((b) => {
    const decided = apps.filter((a) => a.decision && within(ms(a.decision.decidedAt), b.start, b.end + (b.end === now.getTime() ? 1 : 0)))
    return {
      periodStart: new Date(b.start).toISOString(),
      submitted: apps.filter((a) => within(ms(a.createdAt), b.start, b.end + (b.end === now.getTime() ? 1 : 0))).length,
      approved: decided.filter((a) => a.decision!.outcome === 'APPROVED').length,
      rejected: decided.filter((a) => a.decision!.outcome === 'REJECTED').length,
    }
  })

  return {
    period,
    granularity,
    submitted: { current: current.submitted, previous: previous.submitted },
    sanctionedAmount: { current: current.sanctionedAmount, previous: previous.sanctionedAmount },
    approvalRate: { current: current.approvalRate, previous: previous.approvalRate },
    avgTurnaroundDays: { current: current.turnaround, previous: previous.turnaround },
    series,
  }
}
