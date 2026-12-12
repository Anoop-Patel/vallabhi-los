import type { ReactNode } from 'react'
import { ArrowDown, ArrowUp, ChevronsUpDown } from 'lucide-react'
import { cn } from '@/lib/cn'
import { Checkbox } from './form'

export interface Column<T> {
  id: string
  header: string
  cell: (row: T) => ReactNode
  /** Sort key sent to the API; omit for unsortable columns. */
  sortKey?: string
  align?: 'left' | 'right'
  className?: string
  /** Hidden below this breakpoint so the table stays readable on small screens. */
  minWidth?: 'sm' | 'md' | 'lg' | 'xl'
}

export interface SortState {
  key: string
  dir: 'asc' | 'desc'
}

const showAt = { sm: 'hidden sm:table-cell', md: 'hidden md:table-cell', lg: 'hidden lg:table-cell', xl: 'hidden xl:table-cell' }

/**
 * Generic table: tinted header, sortable headers (server-side), optional checkbox selection,
 * column visibility, clickable rows. Sorting/paging stay with the caller so they can live in the URL.
 */
export function DataTable<T>({
  columns,
  rows,
  rowKey,
  hiddenColumns,
  sort,
  onSortChange,
  onRowClick,
  selection,
  loading,
  empty,
  caption,
}: {
  columns: Column<T>[]
  rows: T[]
  rowKey: (row: T) => string
  hiddenColumns?: Set<string>
  sort?: SortState
  onSortChange?: (sort: SortState) => void
  onRowClick?: (row: T) => void
  selection?: { selected: Set<string>; onChange: (next: Set<string>) => void }
  loading?: boolean
  empty?: ReactNode
  caption: string
}) {
  const visible = columns.filter((c) => !hiddenColumns?.has(c.id))
  const allSelected = !!selection && rows.length > 0 && rows.every((r) => selection.selected.has(rowKey(r)))
  const someSelected = !!selection && rows.some((r) => selection.selected.has(rowKey(r)))

  const toggleAll = () => {
    if (!selection) return
    const next = new Set(selection.selected)
    rows.forEach((r) => (allSelected ? next.delete(rowKey(r)) : next.add(rowKey(r))))
    selection.onChange(next)
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[640px] text-sm">
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr className="border-y border-slate-100 bg-slate-50/80 text-left">
            {selection && (
              <th scope="col" className="w-12 py-3 pl-5">
                <Checkbox
                  aria-label="Select all rows on this page"
                  checked={allSelected}
                  ref={(el) => {
                    if (el) el.indeterminate = someSelected && !allSelected
                  }}
                  onChange={toggleAll}
                />
              </th>
            )}
            {visible.map((col, i) => {
              const active = sort && col.sortKey === sort.key
              const ariaSort = active ? (sort.dir === 'asc' ? 'ascending' : 'descending') : col.sortKey ? 'none' : undefined
              return (
                <th
                  key={col.id}
                  scope="col"
                  aria-sort={ariaSort}
                  className={cn(
                    'px-4 py-3 text-[11px] font-semibold tracking-[0.06em] whitespace-nowrap text-slate-500 uppercase',
                    i === 0 && !selection && 'pl-5',
                    i === visible.length - 1 && 'pr-5',
                    col.align === 'right' && 'text-right',
                    col.minWidth && showAt[col.minWidth],
                  )}
                >
                  {col.sortKey && onSortChange ? (
                    <button
                      type="button"
                      onClick={() => onSortChange({ key: col.sortKey!, dir: active && sort.dir === 'desc' ? 'asc' : 'desc' })}
                      className={cn('group inline-flex items-center gap-1 uppercase hover:text-slate-800', active && 'text-slate-900', col.align === 'right' && 'flex-row-reverse')}
                    >
                      {col.header}
                      {active ? (
                        sort.dir === 'asc' ? (
                          <ArrowUp className="size-3.5 text-brand-700" aria-hidden="true" />
                        ) : (
                          <ArrowDown className="size-3.5 text-brand-700" aria-hidden="true" />
                        )
                      ) : (
                        <ChevronsUpDown className="size-3.5 opacity-40 group-hover:opacity-100" aria-hidden="true" />
                      )}
                    </button>
                  ) : (
                    col.header
                  )}
                </th>
              )
            })}
          </tr>
        </thead>
        <tbody className={cn('divide-y divide-slate-100 transition-opacity', loading && 'opacity-60')}>
          {rows.map((row, rowIndex) => {
            const key = rowKey(row)
            const isSelected = selection?.selected.has(key)
            return (
              <tr
                key={key}
                onClick={onRowClick ? () => onRowClick(row) : undefined}
                className={cn('group animate-rise transition-colors', onRowClick && 'cursor-pointer', isSelected ? 'bg-brand-50/50' : 'hover:bg-brand-50/30')}
                style={{ animationDelay: `${Math.min(rowIndex, 12) * 28}ms` }}
              >
                {selection && (
                  <td className="py-3.5 pl-5" onClick={(e) => e.stopPropagation()}>
                    <Checkbox
                      aria-label="Select row"
                      checked={isSelected}
                      onChange={() => {
                        const next = new Set(selection.selected)
                        if (isSelected) next.delete(key)
                        else next.add(key)
                        selection.onChange(next)
                      }}
                    />
                  </td>
                )}
                {visible.map((col, i) => (
                  <td
                    key={col.id}
                    className={cn(
                      'px-4 py-3.5 align-middle',
                      i === 0 && !selection && 'pl-5',
                      i === visible.length - 1 && 'pr-5',
                      col.align === 'right' && 'text-right',
                      col.minWidth && showAt[col.minWidth],
                      col.className,
                    )}
                  >
                    {col.cell(row)}
                  </td>
                ))}
              </tr>
            )
          })}
        </tbody>
      </table>
      {rows.length === 0 && !loading && empty}
    </div>
  )
}

export function TableSkeleton({ rows = 6, cols = 5 }: { rows?: number; cols?: number }) {
  return (
    <div className="divide-y divide-slate-100 border-t border-slate-100" aria-busy="true" aria-label="Loading">
      {Array.from({ length: rows }, (_, r) => (
        <div key={r} className="flex items-center gap-6 px-5 py-4">
          {Array.from({ length: cols }, (_, c) => (
            <div key={c} className={cn('h-4 animate-pulse rounded-md bg-slate-100', c === 0 ? 'w-40' : 'flex-1')} />
          ))}
        </div>
      ))}
    </div>
  )
}
