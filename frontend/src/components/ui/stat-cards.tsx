import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { ArrowDownRight, ArrowRight, ArrowUpRight, Minus, type LucideIcon } from 'lucide-react'
import { cn } from '@/lib/cn'
import { useCountUp } from '@/lib/use-count-up'
import { IconTile, Watermark, type TileTone } from './icon-tile'
import { Sparkline } from './charts'

export interface Trend {
  current: number
  previous: number
  /** For metrics such as turnaround time, a drop is good news. */
  lowerIsBetter?: boolean
}

export function TrendPill({ current, previous, lowerIsBetter, inverted }: Trend & { inverted?: boolean }) {
  if (previous === 0) {
    return current === 0 ? null : (
      <span className={cn('rounded-full px-2 py-0.5 text-[11px] font-semibold', inverted ? 'bg-white/15 text-white' : 'bg-sky-50 text-sky-700 ring-1 ring-inset ring-sky-100')}>New</span>
    )
  }
  const change = ((current - previous) / previous) * 100
  const flat = Math.abs(change) < 0.5
  const good = flat ? null : lowerIsBetter ? change < 0 : change > 0
  const Icon = flat ? Minus : change > 0 ? ArrowUpRight : ArrowDownRight
  return (
    <span
      className={cn(
        'tabular inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 text-[11px] font-semibold',
        inverted
          ? 'bg-white/15 text-white'
          : good === null
            ? 'bg-slate-100 text-slate-600'
            : good
              ? 'bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-200'
              : 'bg-rose-50 text-rose-700 ring-1 ring-inset ring-rose-200',
      )}
      title={`Previous period: ${previous.toLocaleString('en-IN')}`}
    >
      <Icon className="size-3" aria-hidden="true" />
      {flat ? '0%' : `${Math.abs(change).toFixed(Math.abs(change) < 10 ? 1 : 0)}%`}
      <span className="sr-only">{good === null ? 'no change' : good ? 'improvement' : 'decline'} versus previous period</span>
    </span>
  )
}

const KPI_ACCENT: Record<'brand' | 'blue' | 'teal' | 'violet' | 'amber', { color: string; glow: string; tone: TileTone }> = {
  brand: { color: 'var(--color-brand-600)', glow: 'bg-brand-200/50', tone: 'brand' },
  blue: { color: 'var(--color-blue-500)', glow: 'bg-blue-200/50', tone: 'blue' },
  teal: { color: 'var(--color-teal-500)', glow: 'bg-teal-200/50', tone: 'teal' },
  violet: { color: 'var(--color-violet-500)', glow: 'bg-violet-200/50', tone: 'violet' },
  amber: { color: 'var(--color-amber-500)', glow: 'bg-amber-200/50', tone: 'amber' },
}

/**
 * KPI card: animated count-up value, trend vs. previous period, and a full-bleed trend area.
 * `featured` renders the dark brand variant used for the headline metric.
 */
export function KpiCard({
  label,
  value,
  format = (n) => Math.round(n).toLocaleString('en-IN'),
  unit,
  icon: Icon,
  accent = 'brand',
  trend,
  series,
  footnote,
  featured,
}: {
  label: string
  value: number | undefined
  format?: (n: number) => string
  unit?: string
  icon: LucideIcon
  accent?: keyof typeof KPI_ACCENT
  trend?: Trend
  series?: number[]
  footnote?: ReactNode
  featured?: boolean
}) {
  const animated = useCountUp(value)
  const a = KPI_ACCENT[accent]
  const loading = value === undefined

  return (
    <div
      className={cn(
        'lift group relative flex min-h-[188px] flex-col overflow-hidden rounded-3xl border p-5',
        featured ? 'border-brand-800 bg-linear-to-br from-brand-700 via-brand-800 to-brand-950 text-white' : 'border-slate-200/80 bg-white shadow-card',
      )}
    >
      <div className={cn('pointer-events-none absolute -top-16 -right-16 size-44 rounded-full blur-3xl transition-opacity duration-500 group-hover:opacity-100', featured ? 'bg-brand-400/30' : cn(a.glow, 'opacity-60'))} aria-hidden="true" />

      <div className="relative flex items-center justify-between gap-3">
        <span className="flex items-center gap-2.5">
          {featured ? (
            <span className="flex size-9 items-center justify-center rounded-xl bg-white/15 ring-1 ring-white/20">
              <Icon className="size-[18px]" aria-hidden="true" />
            </span>
          ) : (
            <IconTile icon={Icon} tone={a.tone} size="sm" />
          )}
          <span className={cn('text-[11px] font-semibold tracking-[0.08em] uppercase', featured ? 'text-brand-100' : 'text-slate-500')}>{label}</span>
        </span>
        {trend && !loading && <TrendPill {...trend} inverted={featured} />}
      </div>

      <div className="relative mt-4">
        {loading ? (
          <span className={cn('block h-9 w-28 rounded-lg', featured ? 'bg-white/15' : 'shimmer')} />
        ) : (
          <p className="tabular text-[34px] leading-none font-semibold tracking-tight">
            {format(animated ?? 0)}
            {unit && <span className={cn('ml-1.5 text-base font-medium', featured ? 'text-brand-200' : 'text-slate-400')}>{unit}</span>}
          </p>
        )}
        {footnote && <p className={cn('mt-2 text-xs', featured ? 'text-brand-100/90' : 'text-slate-500')}>{footnote}</p>}
      </div>

      <div className="relative -mx-5 mt-auto -mb-5 pt-4">
        {series && series.length > 1 && !loading ? (
          <Sparkline values={series} color={featured ? '#ffffff' : a.color} className="h-14" />
        ) : (
          <div className="h-14" />
        )}
      </div>
    </div>
  )
}

/** Compact info card with watermark icon ("Owner · Anoop RBAC"). */
export function InfoCard({ label, children, icon, tone = 'slate', className }: { label: string; children: ReactNode; icon: LucideIcon; tone?: TileTone; className?: string }) {
  return (
    <div className={cn('lift relative min-w-0 overflow-hidden rounded-2xl border border-slate-200/80 bg-white p-4 shadow-card', className)}>
      <div className="flex items-center gap-3">
        <IconTile icon={icon} tone={tone} size="sm" />
        <p className="text-[11px] font-semibold tracking-[0.08em] text-slate-500 uppercase">{label}</p>
      </div>
      <div className="relative mt-3 min-w-0 text-sm font-semibold text-slate-900">{children}</div>
      <Watermark icon={icon} className="size-16" />
    </div>
  )
}

const coverageTones: Record<'brand' | 'blue' | 'amber' | 'rose' | 'violet' | 'slate' | 'teal', { card: string; bar: string; pill: string; icon: string }> = {
  brand: { card: 'from-brand-50 border-brand-100', bar: 'from-brand-400 to-brand-700', pill: 'bg-brand-100 text-brand-800', icon: 'bg-brand-600 text-white' },
  blue: { card: 'from-blue-50 border-blue-100', bar: 'from-blue-400 to-blue-700', pill: 'bg-blue-100 text-blue-800', icon: 'bg-blue-600 text-white' },
  amber: { card: 'from-amber-50 border-amber-100', bar: 'from-amber-300 to-amber-600', pill: 'bg-amber-100 text-amber-800', icon: 'bg-amber-500 text-white' },
  rose: { card: 'from-rose-50 border-rose-100', bar: 'from-rose-300 to-rose-600', pill: 'bg-rose-100 text-rose-800', icon: 'bg-rose-500 text-white' },
  violet: { card: 'from-violet-50 border-violet-100', bar: 'from-violet-400 to-violet-700', pill: 'bg-violet-100 text-violet-800', icon: 'bg-violet-600 text-white' },
  slate: { card: 'from-slate-100/80 border-slate-200', bar: 'from-slate-400 to-slate-700', pill: 'bg-slate-200 text-slate-700', icon: 'bg-slate-800 text-white' },
  teal: { card: 'from-teal-50 border-teal-100', bar: 'from-teal-400 to-teal-700', pill: 'bg-teal-100 text-teal-800', icon: 'bg-teal-600 text-white' },
}

export type CoverageTone = keyof typeof coverageTones

/** Tinted stat card with "N of M" and an animated progress bar. Clickable when `to` is set. */
export function CoverageCard({
  label,
  value,
  of,
  icon: Icon,
  tone = 'brand',
  pill,
  to,
  caption,
}: {
  label: string
  value: number
  of?: number
  icon: LucideIcon
  tone?: CoverageTone
  pill?: string
  to?: string
  caption?: string
}) {
  const t = coverageTones[tone]
  const animated = useCountUp(value) ?? 0
  const pct = of ? Math.round((value / of) * 100) : null
  const body = (
    <>
      <div className="flex items-start justify-between gap-2">
        <span className={cn('flex size-9 items-center justify-center rounded-xl shadow-sm transition-transform duration-300 group-hover:scale-110 group-hover:-rotate-6', t.icon)}>
          <Icon className="size-[18px]" aria-hidden="true" />
        </span>
        {to && <ArrowRight className="size-4 text-slate-300 transition-all group-hover:translate-x-0.5 group-hover:text-slate-600" aria-hidden="true" />}
      </div>
      <p className="mt-3 text-[13px] font-medium text-slate-600">{label}</p>
      <p className="mt-0.5 flex items-baseline gap-1.5">
        <span className="tabular text-3xl font-semibold tracking-tight text-slate-900">{Math.round(animated).toLocaleString('en-IN')}</span>
        {of !== undefined && <span className="tabular text-sm text-slate-400">of {of.toLocaleString('en-IN')}</span>}
      </p>
      {pct !== null && (
        <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-white ring-1 ring-inset ring-slate-900/5" role="presentation">
          <div className={cn('h-full origin-left animate-grow-x rounded-full bg-linear-to-r', t.bar)} style={{ width: `${Math.max(pct, value ? 4 : 0)}%` }} />
        </div>
      )}
      {(pill || caption) && (
        <div className="mt-3 flex items-center justify-between gap-2">
          {caption && <span className="truncate text-xs text-slate-500">{caption}</span>}
          {pill && <span className={cn('ml-auto truncate rounded-full px-2 py-0.5 text-[11px] font-semibold', t.pill)}>{pill}</span>}
        </div>
      )}
    </>
  )
  const classes = cn('lift group relative block overflow-hidden rounded-2xl border bg-linear-to-br to-white to-70% p-4 shadow-card', t.card)
  return to ? (
    <Link to={to} className={classes}>
      {body}
    </Link>
  ) : (
    <div className={classes}>{body}</div>
  )
}
