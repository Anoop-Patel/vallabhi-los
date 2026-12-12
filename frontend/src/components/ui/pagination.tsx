import { ChevronLeft, ChevronRight } from 'lucide-react'
import type { PageMeta } from '@/types/api'
import { cn } from '@/lib/cn'
import { SelectMenu } from './select-menu'

/** Compact list of page numbers with ellipses: 1 … 4 5 6 … 12 */
function pageWindow(page: number, total: number): (number | '…')[] {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1)
  const pages = new Set([1, total, page - 1, page, page + 1])
  const sorted = [...pages].filter((p) => p >= 1 && p <= total).sort((a, b) => a - b)
  const out: (number | '…')[] = []
  sorted.forEach((p, i) => {
    const prev = sorted[i - 1]
    if (prev !== undefined && p - prev > 1) out.push('…')
    out.push(p)
  })
  return out
}

const PAGE_SIZES = ['10', '20', '50'] as const

export function Pagination({
  meta,
  onPageChange,
  onPageSizeChange,
  noun = 'results',
}: {
  meta: PageMeta
  onPageChange: (page: number) => void
  onPageSizeChange?: (pageSize: number) => void
  noun?: string
}) {
  if (meta.total === 0) return null
  const from = (meta.page - 1) * meta.pageSize + 1
  const to = Math.min(meta.page * meta.pageSize, meta.total)
  const navButton = 'inline-flex size-8 items-center justify-center rounded-lg text-[13px] font-medium transition-colors disabled:pointer-events-none disabled:opacity-40'

  return (
    <nav className="flex flex-col gap-3 border-t border-slate-100 px-5 py-3 sm:flex-row sm:items-center sm:justify-between" aria-label="Pagination">
      <div className="flex items-center gap-3 text-[13px] text-slate-500">
        <span>
          Showing <span className="tabular font-semibold text-slate-800">{from}</span>–<span className="tabular font-semibold text-slate-800">{to}</span> of{' '}
          <span className="tabular font-semibold text-slate-800">{meta.total}</span> {noun}
        </span>
        {onPageSizeChange && (
          <SelectMenu
            variant="pill"
            aria-label="Rows per page"
            value={String(meta.pageSize)}
            onChange={(v) => onPageSizeChange(Number(v))}
            options={PAGE_SIZES.map((s) => ({ value: s, label: `${s} / page` }))}
            className="h-8"
          />
        )}
      </div>
      <div className="flex items-center gap-1">
        <button type="button" className={cn(navButton, 'text-slate-500 hover:bg-slate-100')} onClick={() => onPageChange(meta.page - 1)} disabled={meta.page <= 1} aria-label="Previous page">
          <ChevronLeft className="size-4" />
        </button>
        {pageWindow(meta.page, meta.totalPages).map((p, i) =>
          p === '…' ? (
            <span key={`gap-${i}`} className="px-1 text-slate-400">
              …
            </span>
          ) : (
            <button
              key={p}
              type="button"
              onClick={() => onPageChange(p)}
              aria-current={p === meta.page ? 'page' : undefined}
              className={cn(navButton, 'tabular', p === meta.page ? 'bg-brand-700 text-white shadow-sm' : 'text-slate-600 hover:bg-slate-100')}
            >
              {p}
            </button>
          ),
        )}
        <button
          type="button"
          className={cn(navButton, 'text-slate-500 hover:bg-slate-100')}
          onClick={() => onPageChange(meta.page + 1)}
          disabled={meta.page >= meta.totalPages}
          aria-label="Next page"
        >
          <ChevronRight className="size-4" />
        </button>
      </div>
    </nav>
  )
}
