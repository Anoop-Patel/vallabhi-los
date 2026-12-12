import { useState } from 'react'
import type { DashboardInsights } from '@/types/models'
import { cn } from '@/lib/cn'

const fmtBucket = (iso: string, granularity: 'week' | 'month') =>
  new Date(iso).toLocaleDateString('en-IN', granularity === 'month' ? { month: 'short' } : { day: '2-digit', month: 'short' })

const fmtLong = (iso: string, granularity: 'week' | 'month') =>
  granularity === 'week'
    ? `Week of ${new Date(iso).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' })}`
    : new Date(iso).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })

function niceTicks(max: number): number[] {
  const step = max <= 4 ? 1 : max <= 10 ? 2 : max <= 25 ? 5 : Math.ceil(max / 5 / 5) * 5
  const out: number[] = []
  for (let t = step; t < max + step; t += step) out.push(t)
  return out
}

/**
 * Applications received per bucket. One series → one hue (a light-to-dark gradient of it).
 * Values are in the tooltip, the summary strip and a visually hidden table, not on every bar.
 * Bars grow in on load and on every period change (the parent keys this component by period).
 */
export function VolumeChart({ insights }: { insights: DashboardInsights }) {
  const [active, setActive] = useState<number | null>(null)
  const { series, granularity } = insights
  const values = series.map((p) => p.submitted)
  const max = Math.max(1, ...values)
  const ticks = niceTicks(max)
  const top = ticks.at(-1) ?? max
  const total = values.reduce((a, b) => a + b, 0)
  const avg = total / Math.max(series.length, 1)
  const peakIndex = values.indexOf(Math.max(...values))
  const labelEvery = series.length > 8 ? 2 : 1
  const point = active === null ? undefined : series[active]

  return (
    <div>
      {/* Summary strip */}
      <dl className="mb-5 grid grid-cols-3 gap-3">
        <Stat label="Total received" value={total} />
        <Stat label={`Average per ${granularity}`} value={avg.toFixed(1)} />
        <Stat label={`Peak ${granularity}`} value={series[peakIndex] ? fmtBucket(series[peakIndex].periodStart, granularity) : '—'} />
      </dl>

      <div className="relative h-60 pl-8" onPointerLeave={() => setActive(null)}>
        {ticks.map((t) => (
          <div key={t} className="absolute right-0 left-8 border-t border-dashed border-slate-200/80" style={{ bottom: `${(t / top) * 100}%` }}>
            <span className="tabular absolute -top-2 -left-8 w-6 text-right text-[10px] text-slate-400">{t}</span>
          </div>
        ))}

        {/* Average reference line */}
        <div className="pointer-events-none absolute right-0 left-8 z-10 animate-fade-in border-t-2 border-dashed border-amber-400/80" style={{ bottom: `${(avg / top) * 100}%`, animationDelay: '700ms', animationFillMode: 'both' }}>
          <span className="absolute -top-5 left-1 rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-700 ring-1 ring-amber-200">avg {avg.toFixed(1)}</span>
        </div>

        <div className="absolute inset-0 left-8 flex items-end gap-1 border-b border-slate-200 sm:gap-1.5">
          {series.map((p, i) => {
            const isActive = active === i
            const dim = active !== null && !isActive
            return (
              <button
                key={p.periodStart}
                type="button"
                onPointerEnter={() => setActive(i)}
                onFocus={() => setActive(i)}
                onBlur={() => setActive(null)}
                aria-label={`${fmtLong(p.periodStart, granularity)}: ${p.submitted} received, ${p.approved} approved, ${p.rejected} rejected`}
                className={cn('relative flex h-full flex-1 items-end justify-center rounded-t-xl transition-colors focus-visible:outline-none', isActive && 'bg-brand-50/80')}
              >
                <span
                  className={cn(
                    'block w-[72%] max-w-11 origin-bottom animate-grow-y rounded-t-lg bg-linear-to-t transition-[filter,opacity] duration-200',
                    isActive ? 'from-brand-600 to-brand-800 shadow-[0_-6px_20px_-6px_rgb(67_125_34/0.6)]' : 'from-brand-300 to-brand-600',
                    dim && 'opacity-45',
                  )}
                  style={{ height: `${(p.submitted / top) * 100}%`, minHeight: p.submitted ? 4 : 0, animationDelay: `${i * 45}ms` }}
                />
              </button>
            )
          })}
        </div>

        {/* Tooltip */}
        {active !== null && point && (
          <div className="pointer-events-none absolute inset-y-0 right-0 left-8 z-20">
            <div
              key={active}
              className="absolute top-0 w-48 animate-pop rounded-2xl bg-slate-900/95 p-3 text-xs text-white shadow-pop backdrop-blur"
              style={{
                left: `${((active + 0.5) / series.length) * 100}%`,
                transform: active >= series.length / 2 ? 'translateX(calc(-100% - 14px))' : 'translateX(14px)',
              }}
            >
              <p className="font-semibold">{fmtLong(point.periodStart, granularity)}</p>
              <dl className="mt-2 space-y-1.5">
                <TipRow swatch="bg-brand-400" label="Received" value={point.submitted} strong />
                <TipRow swatch="bg-emerald-400" label="Approved" value={point.approved} />
                <TipRow swatch="bg-rose-400" label="Rejected" value={point.rejected} />
              </dl>
            </div>
          </div>
        )}
      </div>

      <div className="mt-2 flex gap-1 pl-8 sm:gap-1.5" aria-hidden="true">
        {series.map((p, i) => (
          <span key={p.periodStart} className={cn('tabular flex-1 truncate text-center text-[10px] transition-colors', i === active ? 'font-semibold text-brand-700' : 'text-slate-400')}>
            {i % labelEvery === (series.length - 1) % labelEvery || i === active ? fmtBucket(p.periodStart, granularity) : ''}
          </span>
        ))}
      </div>

      <table className="sr-only">
        <caption>Applications received, approved and rejected per {granularity}</caption>
        <thead>
          <tr>
            <th scope="col">{granularity === 'week' ? 'Week starting' : 'Month'}</th>
            <th scope="col">Received</th>
            <th scope="col">Approved</th>
            <th scope="col">Rejected</th>
          </tr>
        </thead>
        <tbody>
          {series.map((p) => (
            <tr key={p.periodStart}>
              <td>{fmtBucket(p.periodStart, granularity)}</td>
              <td>{p.submitted}</td>
              <td>{p.approved}</td>
              <td>{p.rejected}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function Stat({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="rounded-2xl bg-slate-50 px-3.5 py-2.5 ring-1 ring-inset ring-slate-200/70">
      <dt className="truncate text-[11px] font-medium text-slate-500">{label}</dt>
      <dd className="tabular mt-0.5 text-lg font-semibold text-slate-900">{value}</dd>
    </div>
  )
}

function TipRow({ swatch, label, value, strong }: { swatch: string; label: string; value: number; strong?: boolean }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <dt className="flex items-center gap-2 text-slate-300">
        <span className={cn('size-2 rounded-full', swatch)} aria-hidden="true" />
        {label}
      </dt>
      <dd className={cn('tabular', strong ? 'font-semibold text-white' : 'text-slate-200')}>{value}</dd>
    </div>
  )
}
