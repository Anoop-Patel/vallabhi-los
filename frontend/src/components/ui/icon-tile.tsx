import type { LucideIcon } from 'lucide-react'
import { cn } from '@/lib/cn'

export type TileTone = 'brand' | 'dark' | 'blue' | 'sky' | 'amber' | 'rose' | 'violet' | 'teal' | 'slate' | 'emerald'

const tones: Record<TileTone, string> = {
  brand: 'bg-brand-50 text-brand-700 ring-brand-100',
  dark: 'bg-slate-900 text-white ring-slate-900',
  blue: 'bg-blue-50 text-blue-700 ring-blue-100',
  sky: 'bg-sky-50 text-sky-700 ring-sky-100',
  amber: 'bg-amber-50 text-amber-700 ring-amber-100',
  rose: 'bg-rose-50 text-rose-700 ring-rose-100',
  violet: 'bg-violet-50 text-violet-700 ring-violet-100',
  teal: 'bg-teal-50 text-teal-700 ring-teal-100',
  slate: 'bg-slate-100 text-slate-600 ring-slate-200',
  emerald: 'bg-emerald-50 text-emerald-700 ring-emerald-100',
}

const sizes = {
  sm: { box: 'size-8 rounded-lg', icon: 'size-4' },
  md: { box: 'size-10 rounded-xl', icon: 'size-[18px]' },
  lg: { box: 'size-12 rounded-2xl', icon: 'size-5' },
}

export function IconTile({ icon: Icon, tone = 'brand', size = 'md', className }: { icon: LucideIcon; tone?: TileTone; size?: keyof typeof sizes; className?: string }) {
  return (
    <span className={cn('flex shrink-0 items-center justify-center ring-1 ring-inset', tones[tone], sizes[size].box, className)} aria-hidden="true">
      <Icon className={sizes[size].icon} strokeWidth={2} />
    </span>
  )
}

/** Large faded icon in a card corner, as in the reference cards. Purely decorative. */
export function Watermark({ icon: Icon, className }: { icon: LucideIcon; className?: string }) {
  return (
    <Icon
      className={cn('pointer-events-none absolute -right-3 -bottom-4 size-20 text-slate-900/[0.04]', className)}
      strokeWidth={1.5}
      aria-hidden="true"
    />
  )
}
