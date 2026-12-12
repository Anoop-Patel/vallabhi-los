import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import {
  ArrowDownWideNarrow,
  CalendarDays,
  CalendarPlus,
  ChevronRight,
  Columns3,
  Download,
  FilePlus2,
  Filter,
  Flame,
  FolderKanban,
  Inbox,
  IndianRupee,
  RefreshCcw,
  Search,
  SlidersHorizontal,
  X,
} from 'lucide-react'
import { toast } from 'sonner'
import { Button, ButtonLink } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { EmptyState, ErrorState } from '@/components/ui/feedback'
import { Checkbox, Input, Switch } from '@/components/ui/form'
import { PageHeader } from '@/components/ui/page-header'
import { Pagination } from '@/components/ui/pagination'
import { Popover } from '@/components/ui/menu'
import { SelectMenu } from '@/components/ui/select-menu'
import { Avatar } from '@/components/ui/avatar'
import { Chip } from '@/components/ui/badge'
import { DataTable, TableSkeleton, type Column, type SortState } from '@/components/ui/data-table'
import { PURPOSE_LABEL, STATUS_META } from '@/constants/display'
import { useCurrentUser } from '@/features/auth/use-auth'
import { useDashboardSummary } from '@/features/dashboard/api'
import { cn } from '@/lib/cn'
import { formatDate, formatINR, formatRelative } from '@/lib/format'
import { useDebouncedValue } from '@/lib/use-debounced-value'
import type { ApplicationListQuery } from '@/types/api'
import { APPLICATION_STATUSES, type ApplicationStatus } from '@/types/enums'
import type { ApplicationSummary } from '@/types/models'
import { StatusBadge } from '../components/status-badge'
import { LIST_TABS, TAB_LABEL, countFor, tabStatuses, tabsFor, type ListTab } from '../list-tabs'
import { useApplications } from '../queries'

const SORT_OPTIONS = [
  { value: 'updatedAt:desc', label: 'Recently updated', description: 'Latest activity first', icon: RefreshCcw },
  { value: 'createdAt:desc', label: 'Newest first', description: 'By submission date', icon: CalendarPlus },
  { value: 'createdAt:asc', label: 'Oldest first', description: 'Longest waiting on top', icon: CalendarDays },
  { value: 'loanAmount:desc', label: 'Amount: high to low', icon: IndianRupee },
  { value: 'loanAmount:asc', label: 'Amount: low to high', icon: IndianRupee },
] as const
type SortValue = (typeof SORT_OPTIONS)[number]['value']

const PAGE_SIZES = [10, 20, 50]
const COLUMNS_KEY = 'loanflow.applications.hiddenColumns'

function parseStatuses(value: string | null): ApplicationStatus[] {
  if (!value) return []
  return value.split(',').filter((s): s is ApplicationStatus => APPLICATION_STATUSES.includes(s as ApplicationStatus))
}

export function ApplicationsPage() {
  const user = useCurrentUser()
  const navigate = useNavigate()
  const isCustomer = user.role === 'CUSTOMER'
  const canBeAssigned = user.role === 'OPS' || user.role === 'CREDIT'
  const [params, setParams] = useSearchParams()

  // URL is the single source of truth for filters, sort and paging.
  const explicitStatuses = parseStatuses(params.get('status'))
  const tabParam = params.get('tab') as ListTab | null
  const tab: ListTab | null = explicitStatuses.length ? null : tabParam && LIST_TABS.includes(tabParam) ? tabParam : 'all'
  const statuses = explicitStatuses.length ? explicitStatuses : tabStatuses(tab ?? 'all', user.role)
  const page = Math.max(1, Number(params.get('page')) || 1)
  const pageSize = PAGE_SIZES.includes(Number(params.get('pageSize'))) ? Number(params.get('pageSize')) : 10
  const sort = (SORT_OPTIONS.some((o) => o.value === params.get('sort')) ? params.get('sort') : 'updatedAt:desc') as SortValue
  const assignedToMe = params.get('mine') === '1'
  const fromDate = params.get('from') ?? ''
  const toDate = params.get('to') ?? ''

  const [searchInput, setSearchInput] = useState(params.get('q') ?? '')
  const search = useDebouncedValue(searchInput.trim(), 300)
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [hidden, setHidden] = useState<Set<string>>(() => new Set(JSON.parse(localStorage.getItem(COLUMNS_KEY) ?? '[]') as string[]))

  const update = (changes: Record<string, string | null>, resetPage = true) => {
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev)
        for (const [key, value] of Object.entries(changes)) {
          if (value === null || value === '') next.delete(key)
          else next.set(key, value)
        }
        if (resetPage) next.delete('page')
        return next
      },
      { replace: true },
    )
  }

  useEffect(() => {
    if ((params.get('q') ?? '') !== search) update({ q: search || null })
    // eslint-disable-next-line react-hooks/exhaustive-deps -- sync debounced search into the URL
  }, [search])

  const query: ApplicationListQuery = {
    page,
    pageSize,
    sort,
    status: statuses.length ? statuses : undefined,
    search: search || undefined,
    assignedToMe: assignedToMe || undefined,
    fromDate: fromDate || undefined,
    toDate: toDate || undefined,
  }
  const { data, isPending, isError, error, refetch, isFetching } = useApplications(query)
  const summary = useDashboardSummary()

  const toggleColumn = (id: string) => {
    setHidden((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      localStorage.setItem(COLUMNS_KEY, JSON.stringify([...next]))
      return next
    })
  }

  const columns = useMemo<Column<ApplicationSummary>[]>(() => {
    const cols: Column<ApplicationSummary>[] = [
      {
        id: 'application',
        header: 'Application',
        cell: (row) => (
          <div className="min-w-0">
            <Link
              to={`/applications/${row.id}`}
              onClick={(e) => e.stopPropagation()}
              className="font-mono text-[13px] font-semibold text-slate-900 hover:text-brand-700 focus-visible:outline-2 focus-visible:outline-brand-600"
            >
              {row.applicationNo}
            </Link>
            <p className="mt-0.5 text-xs text-slate-500">{PURPOSE_LABEL[row.purpose]} loan</p>
          </div>
        ),
      },
      {
        id: 'applicant',
        header: 'Applicant',
        cell: (row) => (
          <span className="flex items-center gap-2.5">
            <Avatar name={row.applicantName} size="sm" />
            <span className="truncate font-medium text-slate-800">{row.applicantName}</span>
          </span>
        ),
      },
      {
        id: 'amount',
        header: 'Amount',
        sortKey: 'loanAmount',
        align: 'right',
        cell: (row) => <span className="tabular font-semibold text-slate-900">{formatINR(row.loanAmount)}</span>,
      },
      {
        id: 'tenure',
        header: 'Tenure',
        minWidth: 'xl',
        cell: (row) => <span className="tabular text-slate-600">{row.tenureMonths} mo</span>,
      },
      { id: 'status', header: 'Status', cell: (row) => <StatusBadge status={row.status} size="sm" /> },
    ]
    if (!isCustomer) {
      cols.push({
        id: 'assignee',
        header: 'Assigned to',
        minWidth: 'lg',
        cell: (row) => {
          const person = row.assignedCredit ?? row.assignedOps
          return person ? (
            <span className="flex items-center gap-2">
              <Avatar name={person.name} size="xs" muted />
              <span className="truncate text-[13px] text-slate-700">{person.name}</span>
            </span>
          ) : (
            <span className="text-xs text-slate-400">Unassigned</span>
          )
        },
      })
    }
    cols.push(
      {
        id: 'submitted',
        header: 'Submitted',
        sortKey: 'createdAt',
        minWidth: 'lg',
        cell: (row) => <Chip icon={<CalendarDays className="size-3 text-slate-400" />}>{formatDate(row.createdAt)}</Chip>,
      },
      {
        id: 'updated',
        header: 'Updated',
        sortKey: 'updatedAt',
        cell: (row) => <span className="text-[13px] whitespace-nowrap text-slate-500">{formatRelative(row.updatedAt)}</span>,
      },
      {
        id: 'open',
        header: '',
        className: 'w-10',
        cell: () => <ChevronRight className="size-4 text-slate-300 transition group-hover:translate-x-0.5 group-hover:text-slate-500" aria-hidden="true" />,
      },
    )
    return cols
  }, [isCustomer])

  const hideable = columns.filter((c) => !['application', 'open'].includes(c.id))
  const [sortKey, sortDir] = sort.split(':') as [string, 'asc' | 'desc']
  const sortState: SortState = { key: sortKey, dir: sortDir }
  const onSortChange = (next: SortState) => {
    const value = `${next.key}:${next.dir}`
    if (SORT_OPTIONS.some((o) => o.value === value)) update({ sort: value }, false)
  }

  const filterCount = (assignedToMe ? 1 : 0) + (fromDate ? 1 : 0) + (toDate ? 1 : 0)
  const hasFilters = explicitStatuses.length > 0 || Boolean(search) || filterCount > 0 || (tab !== null && tab !== 'all')

  const exportCsv = () => {
    const rows = (data?.data ?? []).filter((r) => selected.size === 0 || selected.has(r.id))
    const header = ['Application', 'Applicant', 'Amount (INR)', 'Tenure (months)', 'Purpose', 'Status', 'Ops', 'Credit', 'Submitted', 'Updated']
    const escape = (v: string | number) => `"${String(v).replace(/"/g, '""')}"`
    const lines = rows.map((r) =>
      [r.applicationNo, r.applicantName, r.loanAmount, r.tenureMonths, PURPOSE_LABEL[r.purpose], STATUS_META[r.status].label, r.assignedOps?.name ?? '', r.assignedCredit?.name ?? '', r.createdAt, r.updatedAt]
        .map(escape)
        .join(','),
    )
    const blob = new Blob([[header.map(escape).join(','), ...lines].join('\n')], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `applications-${new Date().toISOString().slice(0, 10)}.csv`
    a.click()
    URL.revokeObjectURL(url)
    toast.success(`Exported ${rows.length} application${rows.length === 1 ? '' : 's'}`)
  }

  const TAB_DOT: Record<ListTab, string> = {
    all: 'bg-slate-400',
    action: 'bg-rose-500',
    review: 'bg-sky-500',
    docs: 'bg-amber-500',
    approved: 'bg-emerald-500',
    rejected: 'bg-slate-600',
    disbursed: 'bg-brand-600',
  }
  const tabOptions = tabsFor(user.role).map((t) => ({
    value: t,
    label: t === 'action' && isCustomer ? 'Needs your action' : TAB_LABEL[t],
    count: countFor(tabStatuses(t, user.role), summary.data?.byStatus, summary.data?.total),
    dot: TAB_DOT[t],
  }))
  const actionCount = tabOptions.find((o) => o.value === 'action')?.count ?? 0
  const selectTab = (value: ListTab) => {
    setSelected(new Set())
    update({ tab: value === 'all' ? null : value, status: null })
  }

  return (
    <div className="animate-rise">
      <PageHeader
        icon={FolderKanban}
        title={isCustomer ? 'My applications' : 'Applications'}
        description={isCustomer ? 'Track the status of every loan you have applied for.' : 'Review, filter and act on loan applications.'}
        actions={
          <>
            <Button variant="secondary" leftIcon={<Download className="size-4" />} onClick={exportCsv} disabled={!data?.data.length}>
              {selected.size ? `Export ${selected.size}` : 'Export'}
            </Button>
            {isCustomer && (
              <ButtonLink to="/applications/new" leftIcon={<FilePlus2 className="size-4" />}>
                Apply for a loan
              </ButtonLink>
            )}
          </>
        }
      />

      <Card className="overflow-visible">
        <div className="flex flex-col gap-4 p-4 sm:p-5">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
              <SelectMenu<ListTab>
                variant="pill"
                aria-label="Filter applications"
                leadingIcon={Filter}
                placeholder="Custom status filter"
                value={tab ?? undefined}
                onChange={selectTab}
                options={tabOptions}
                searchable={false}
                className="h-10 w-full sm:w-56"
                menuClassName="w-64"
              />
              <div className="relative min-w-0 sm:w-72">
                <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
                <Input
                  type="search"
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  placeholder={isCustomer ? 'Search application ID' : 'Search ID or applicant'}
                  className="h-10 rounded-full pl-10"
                  aria-label="Search applications"
                />
              </div>
              {actionCount > 0 && tab !== 'action' && (
                <button
                  type="button"
                  onClick={() => selectTab('action')}
                  className="inline-flex h-10 animate-pop items-center justify-center gap-1.5 rounded-full bg-rose-50 px-3.5 text-[13px] font-semibold text-rose-700 ring-1 ring-rose-200 transition hover:bg-rose-100"
                >
                  <Flame className="size-4" aria-hidden="true" />
                  {actionCount} need{actionCount === 1 ? 's' : ''} action
                </button>
              )}
            </div>
            <div className="flex items-center justify-end gap-2">
              <div className="hidden md:block">
              <Popover
                label="Columns"
                width="w-60"
                trigger={(props) => (
                  <Button {...props} variant="secondary" size="sm" leftIcon={<Columns3 className="size-4" />}>
                    Columns
                  </Button>
                )}
              >
                <p className="px-2 pt-1 pb-2 text-[11px] font-semibold tracking-[0.08em] text-slate-400 uppercase">Show columns</p>
                {hideable.map((c) => (
                  <label key={c.id} className="flex cursor-pointer items-center justify-between gap-3 rounded-xl px-2 py-2 text-sm text-slate-700 hover:bg-slate-50">
                    {c.header}
                    <Switch checked={!hidden.has(c.id)} onChange={() => toggleColumn(c.id)} label={`Show ${c.header}`} />
                  </label>
                ))}
              </Popover>
              </div>

              <Popover
                label="Sort and filters"
                width="w-80"
                trigger={(props) => (
                  <Button {...props} variant="secondary" size="sm" leftIcon={<SlidersHorizontal className="size-4" />}>
                    Sort &amp; filters
                    {filterCount > 0 && <span className="tabular ml-1 rounded-full bg-brand-700 px-1.5 text-[11px] text-white">{filterCount}</span>}
                  </Button>
                )}
              >
                <div className="space-y-4 p-2">
                  <div>
                    <p className="mb-1.5 text-[13px] font-medium text-slate-700">Sort by</p>
                    <SelectMenu aria-label="Sort by" value={sort} onChange={(v) => update({ sort: v }, false)} options={[...SORT_OPTIONS]} leadingIcon={ArrowDownWideNarrow} />
                  </div>
                  <div>
                    <p className="mb-1.5 text-[13px] font-medium text-slate-700">Submitted between</p>
                    <div className="grid grid-cols-2 gap-2">
                      <Input type="date" aria-label="From date" value={fromDate} max={toDate || undefined} onChange={(e) => update({ from: e.target.value || null })} className="h-10 px-2.5 text-[13px]" />
                      <Input type="date" aria-label="To date" value={toDate} min={fromDate || undefined} onChange={(e) => update({ to: e.target.value || null })} className="h-10 px-2.5 text-[13px]" />
                    </div>
                  </div>
                  {canBeAssigned && (
                    <label className="flex cursor-pointer items-center justify-between gap-3 rounded-xl bg-slate-50 px-3 py-2.5 text-sm text-slate-700">
                      Assigned to me
                      <Switch checked={assignedToMe} onChange={(v) => update({ mine: v ? '1' : null })} label="Assigned to me" />
                    </label>
                  )}
                  <div className="flex justify-end border-t border-slate-100 pt-3">
                    <Button variant="ghost" size="sm" onClick={() => update({ from: null, to: null, mine: null, sort: null })}>
                      Reset
                    </Button>
                  </div>
                </div>
              </Popover>
            </div>
          </div>

          {(hasFilters || selected.size > 0) && (
            <div className="flex flex-wrap items-center gap-2 text-xs">
              {explicitStatuses.map((s) => (
                <FilterChip key={s} onRemove={() => update({ status: explicitStatuses.filter((x) => x !== s).join(',') || null })}>
                  Status: {STATUS_META[s].label}
                </FilterChip>
              ))}
              {search && <FilterChip onRemove={() => setSearchInput('')}>Search: “{search}”</FilterChip>}
              {assignedToMe && <FilterChip onRemove={() => update({ mine: null })}>Assigned to me</FilterChip>}
              {fromDate && <FilterChip onRemove={() => update({ from: null })}>From {formatDate(fromDate)}</FilterChip>}
              {toDate && <FilterChip onRemove={() => update({ to: null })}>To {formatDate(toDate)}</FilterChip>}
              {hasFilters && (
                <button
                  type="button"
                  className="font-medium text-slate-500 underline-offset-2 hover:text-slate-800 hover:underline"
                  onClick={() => {
                    setSearchInput('')
                    update({ status: null, q: null, mine: null, from: null, to: null, tab: null })
                  }}
                >
                  Clear all
                </button>
              )}
              {selected.size > 0 && (
                <span className="ml-auto flex items-center gap-2 rounded-full bg-brand-50 px-3 py-1 font-medium text-brand-800 ring-1 ring-brand-100">
                  {selected.size} selected
                  <button type="button" onClick={() => setSelected(new Set())} aria-label="Clear selection" className="rounded-full p-0.5 hover:bg-brand-100">
                    <X className="size-3" />
                  </button>
                </span>
              )}
            </div>
          )}
        </div>

        <div aria-busy={isFetching}>
          {isPending ? (
            <TableSkeleton cols={6} />
          ) : isError ? (
            <ErrorState message={error.message} onRetry={() => void refetch()} />
          ) : data.data.length === 0 ? (
            <div className="border-t border-slate-100">
              {hasFilters ? (
                <EmptyState icon={Search} title="No matching applications" description="Try removing a filter or searching for something else." />
              ) : (
                <EmptyState
                  icon={Inbox}
                  title={isCustomer ? 'You have not applied yet' : 'No applications yet'}
                  description={isCustomer ? 'Apply for a loan in a few minutes and track it here.' : 'New applications will appear here.'}
                  action={isCustomer && <ButtonLink to="/applications/new">Apply for a loan</ButtonLink>}
                />
              )}
            </div>
          ) : (
            <>
              <div className="hidden md:block">
                <DataTable
                  caption="Loan applications"
                  columns={columns}
                  rows={data.data}
                  rowKey={(r) => r.id}
                  hiddenColumns={hidden}
                  sort={sortState}
                  onSortChange={onSortChange}
                  onRowClick={(r) => navigate(`/applications/${r.id}`)}
                  selection={{ selected, onChange: setSelected }}
                  loading={isFetching && !isPending}
                />
              </div>
              <MobileList rows={data.data} selected={selected} onSelect={setSelected} showAssignee={!isCustomer} />
              <Pagination
                meta={data.meta}
                noun="applications"
                onPageChange={(p) => update({ page: String(p) }, false)}
                onPageSizeChange={(size) => update({ pageSize: String(size) })}
              />
            </>
          )}
        </div>
      </Card>
    </div>
  )
}

function FilterChip({ children, onRemove }: { children: React.ReactNode; onRemove: () => void }) {
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-white py-1 pr-1 pl-3 font-medium text-slate-700 ring-1 ring-slate-200">
      {children}
      <button type="button" onClick={onRemove} className="rounded-full p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700" aria-label="Remove filter">
        <X className="size-3" />
      </button>
    </span>
  )
}

/** Below md the table becomes stacked cards; selection still works. */
function MobileList({
  rows,
  selected,
  onSelect,
  showAssignee,
}: {
  rows: ApplicationSummary[]
  selected: Set<string>
  onSelect: (next: Set<string>) => void
  showAssignee: boolean
}) {
  return (
    <ul className="divide-y divide-slate-100 border-t border-slate-100 md:hidden">
      {rows.map((row) => {
        const isSelected = selected.has(row.id)
        const person = row.assignedCredit ?? row.assignedOps
        return (
          <li key={row.id} className={cn('flex gap-3 px-4 py-4', isSelected && 'bg-brand-50/50')}>
            <Checkbox
              aria-label={`Select ${row.applicationNo}`}
              checked={isSelected}
              className="mt-1"
              onChange={() => {
                const next = new Set(selected)
                if (isSelected) next.delete(row.id)
                else next.add(row.id)
                onSelect(next)
              }}
            />
            <Link to={`/applications/${row.id}`} className="min-w-0 flex-1">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="truncate font-medium text-slate-900">{row.applicantName}</p>
                  <p className="font-mono text-xs text-slate-500">{row.applicationNo}</p>
                </div>
                <p className="tabular shrink-0 font-semibold text-slate-900">{formatINR(row.loanAmount)}</p>
              </div>
              <div className="mt-2.5 flex flex-wrap items-center gap-2">
                <StatusBadge status={row.status} size="sm" />
                <span className="text-xs text-slate-400">{formatRelative(row.updatedAt)}</span>
                {showAssignee && person && <span className="text-xs text-slate-500">· {person.name}</span>}
              </div>
            </Link>
          </li>
        )
      })}
    </ul>
  )
}
