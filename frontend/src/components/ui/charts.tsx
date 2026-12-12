import { useId } from 'react'
import { cn } from '@/lib/cn'

function toPath(values: number[], w: number, h: number, pad = 3) {
  const max = Math.max(...values, 1)
  const min = Math.min(...values, 0)
  const span = max - min || 1
  const step = w / (values.length - 1)
  const pts = values.map((v, i) => [i * step, h - pad - ((v - min) / span) * (h - pad * 2)] as const)
  // Smooth curve (cardinal-ish) so the trend reads as a flow, not a zig-zag.
  let d = `M${pts[0]![0]},${pts[0]![1]}`
  for (let i = 1; i < pts.length; i++) {
    const [x0, y0] = pts[i - 1]!
    const [x1, y1] = pts[i]!
    const cx = (x0 + x1) / 2
    d += ` C${cx},${y0} ${cx},${y1} ${x1},${y1}`
  }
  return { line: d, area: `${d} L${w},${h} L0,${h} Z` }
}

/**
 * Trend line with a soft gradient area. Single series, single hue.
 * The line draws itself in.
 */
export function Sparkline({ values, className, color = 'var(--color-brand-600)', fill = true }: { values: number[]; className?: string; color?: string; fill?: boolean }) {
  const gid = useId()
  if (values.length < 2) return <div className={cn('h-10 w-full', className)} />
  const w = 120
  const h = 40
  const { line, area } = toPath(values, w, h)
  return (
    <svg viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" className={cn('h-10 w-full overflow-visible', className)} aria-hidden="true">
      <defs>
        <linearGradient id={gid} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity={0.28} />
          <stop offset="100%" stopColor={color} stopOpacity={0} />
        </linearGradient>
      </defs>
      {fill && <path d={area} fill={`url(#${gid})`} className="animate-fade-in" style={{ animationDuration: '900ms' }} />}
      <path
        d={line}
        fill="none"
        stroke={color}
        strokeWidth={2}
        strokeLinecap="round"
        vectorEffect="non-scaling-stroke"
        pathLength={1}
        strokeDasharray={1}
        className="animate-draw"
      />
    </svg>
  )
}

/** Circular progress (queue rows). */
export function ProgressRing({ value, size = 28, className, label }: { value: number; size?: number; className?: string; label?: string }) {
  const stroke = 3
  const r = (size - stroke) / 2
  const pct = Math.max(0, Math.min(1, value))
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className={cn('-rotate-90 shrink-0', className)} role="img" aria-label={label ?? `${Math.round(pct * 100)}% complete`}>
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--color-slate-200)" strokeWidth={stroke} />
      <circle
        cx={size / 2}
        cy={size / 2}
        r={r}
        fill="none"
        stroke={pct === 1 ? 'var(--color-brand-700)' : 'var(--color-brand-500)'}
        strokeWidth={stroke}
        strokeLinecap="round"
        pathLength={1}
        strokeDasharray={`${pct} 1`}
        style={{ transition: 'stroke-dasharray 700ms cubic-bezier(0.16,1,0.3,1)' }}
      />
    </svg>
  )
}
