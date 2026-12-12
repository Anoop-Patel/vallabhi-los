import { cn } from '@/lib/cn'
import { initials } from '@/lib/format'

const PALETTE = [
  'bg-blue-500 text-white',
  'bg-teal-500 text-white',
  'bg-violet-500 text-white',
  'bg-amber-500 text-white',
  'bg-rose-500 text-white',
  'bg-sky-600 text-white',
  'bg-brand-600 text-white',
  'bg-indigo-500 text-white',
]

/** Stable colour per name, so the same person always looks the same. */
function colourFor(name: string) {
  let hash = 0
  for (const ch of name) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0
  return PALETTE[hash % PALETTE.length]
}

const sizes = { xs: 'size-6 text-[10px]', sm: 'size-7 text-[11px]', md: 'size-9 text-xs', lg: 'size-11 text-sm' }

export function Avatar({ name, size = 'md', className, muted }: { name: string; size?: keyof typeof sizes; className?: string; muted?: boolean }) {
  return (
    <span
      className={cn('inline-flex shrink-0 items-center justify-center rounded-full font-semibold ring-2 ring-white', muted ? 'bg-slate-200 text-slate-600' : colourFor(name), sizes[size], className)}
      aria-hidden="true"
    >
      {initials(name)}
    </span>
  )
}

/** Avatar + name pill ("AR Anoop RBAC"). */
export function PersonChip({ name, meta, className }: { name: string; meta?: string; className?: string }) {
  return (
    <span className={cn('inline-flex max-w-full items-center gap-2 rounded-full border border-slate-200 bg-white py-1 pr-3 pl-1', className)}>
      <Avatar name={name} size="xs" muted />
      <span className="truncate text-[13px] font-medium text-slate-800">{name}</span>
      {meta && <span className="truncate text-xs text-slate-400">{meta}</span>}
    </span>
  )
}
