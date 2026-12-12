import { ChevronLeft, ChevronRight } from 'lucide-react'
import type { PageMeta } from '@/types/api'
import { Button } from './button'

export function Pagination({ meta, onPageChange }: { meta: PageMeta; onPageChange: (page: number) => void }) {
  if (meta.total === 0) return null
  const from = (meta.page - 1) * meta.pageSize + 1
  const to = Math.min(meta.page * meta.pageSize, meta.total)

  return (
    <nav className="flex items-center justify-between gap-4 border-t border-slate-100 px-5 py-3" aria-label="Pagination">
      <p className="text-sm text-slate-600">
        Showing <span className="tabular font-medium">{from}</span>–<span className="tabular font-medium">{to}</span> of{' '}
        <span className="tabular font-medium">{meta.total}</span>
      </p>
      <div className="flex items-center gap-2">
        <Button
          variant="secondary"
          size="sm"
          onClick={() => onPageChange(meta.page - 1)}
          disabled={meta.page <= 1}
          leftIcon={<ChevronLeft className="size-4" />}
        >
          Previous
        </Button>
        <Button variant="secondary" size="sm" onClick={() => onPageChange(meta.page + 1)} disabled={meta.page >= meta.totalPages}>
          Next
          <ChevronRight className="size-4" />
        </Button>
      </div>
    </nav>
  )
}
