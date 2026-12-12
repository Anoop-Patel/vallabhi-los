import { useState } from 'react'
import { Gavel } from 'lucide-react'
import { Card, CardBody, CardHeader } from '@/components/ui/card'
import { IconTile } from '@/components/ui/icon-tile'
import { Skeleton } from '@/components/ui/spinner'
import { cn } from '@/lib/cn'
import { useCountUp } from '@/lib/use-count-up'
import type { DashboardInsights } from '@/types/models'

/**
 * Credit decisions in the selected period: approved vs rejected.
 * Two categories, labelled directly in the legend (never colour alone); a 2px gap separates the arcs.
 */
export function OutcomeDonut({ insights, periodLabel, className }: { insights: DashboardInsights | undefined; periodLabel: string; className?: string }) {
  const [hover, setHover] = useState<'approved' | 'rejected' | null>(null)
  const approved = insights?.series.reduce((n, p) => n + p.approved, 0) ?? 0
  const rejected = insights?.series.reduce((n, p) => n + p.rejected, 0) ?? 0
  const decided = approved + rejected
  const rate = useCountUp(decided ? (approved / decided) * 100 : 0) ?? 0

  const size = 180
  const stroke = 20
  const r = (size - stroke) / 2
  const c = 2 * Math.PI * r
  const gap = decided && approved && rejected ? 4 / c : 0 // ~2px each side, as a fraction of the circumference
  const aShare = decided ? approved / decided : 0
  const segments = [
    { key: 'approved' as const, label: 'Approved', value: approved, share: aShare, offset: 0, color: 'var(--color-brand-600)', dot: 'bg-brand-600' },
    { key: 'rejected' as const, label: 'Rejected', value: rejected, share: 1 - aShare, offset: aShare, color: 'var(--color-rose-400)', dot: 'bg-rose-400' },
  ]

  return (
    <Card className={cn('animate-rise', className)}>
      <CardHeader eyebrow="Outcomes" title="Credit decisions" description={`Decided in the selected period vs ${periodLabel}`} icon={<IconTile icon={Gavel} tone="brand" />} />
      <CardBody>
        {!insights ? (
          <Skeleton className="mx-auto size-44 rounded-full" />
        ) : decided === 0 ? (
          <p className="py-16 text-center text-sm text-slate-500">No credit decisions in this period.</p>
        ) : (
          <div className="flex flex-col items-center gap-6">
            <div className="relative" style={{ width: size, height: size }} onPointerLeave={() => setHover(null)}>
              <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90" role="img" aria-label={`${approved} approved, ${rejected} rejected`}>
                <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--color-slate-100)" strokeWidth={stroke} />
                {segments.map((seg) =>
                  seg.value > 0 ? (
                    <circle
                      key={seg.key}
                      cx={size / 2}
                      cy={size / 2}
                      r={r}
                      fill="none"
                      stroke={seg.color}
                      strokeWidth={hover === seg.key ? stroke + 4 : stroke}
                      pathLength={1}
                      strokeDasharray={`${Math.max(seg.share - gap, 0.001)} 1`}
                      strokeDashoffset={-(seg.offset + gap / 2)}
                      className="ring-in cursor-pointer transition-[stroke-width,opacity] duration-200"
                      style={{ opacity: hover && hover !== seg.key ? 0.4 : 1, animationDelay: seg.key === 'rejected' ? '250ms' : '0ms' }}
                      onPointerEnter={() => setHover(seg.key)}
                    />
                  ) : null,
                )}
              </svg>
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
                <span className="tabular text-3xl font-semibold tracking-tight text-slate-900">
                  {hover ? (hover === 'approved' ? approved : rejected) : `${rate.toFixed(0)}%`}
                </span>
                <span className="text-xs text-slate-500">{hover ? (hover === 'approved' ? 'approved' : 'rejected') : 'approval rate'}</span>
              </div>
            </div>
            <ul className="grid w-full grid-cols-2 gap-2">
              {segments.map((seg) => (
                <li
                  key={seg.key}
                  onPointerEnter={() => setHover(seg.key)}
                  onPointerLeave={() => setHover(null)}
                  className={cn('rounded-2xl px-3.5 py-2.5 ring-1 ring-inset transition', hover === seg.key ? 'bg-white shadow-sm ring-slate-300' : 'bg-slate-50 ring-slate-200/70')}
                >
                  <span className="flex items-center gap-2 text-xs font-medium text-slate-600">
                    <span className={cn('size-2 rounded-full', seg.dot)} aria-hidden="true" />
                    {seg.label}
                  </span>
                  <span className="mt-0.5 flex items-baseline gap-1.5">
                    <span className="tabular text-xl font-semibold text-slate-900">{seg.value}</span>
                    <span className="tabular text-xs text-slate-400">{Math.round(seg.share * 100)}%</span>
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </CardBody>
    </Card>
  )
}
