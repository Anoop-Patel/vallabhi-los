import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router'
import { FilePlus2, Inbox, Search, X } from 'lucide-react'
import { ButtonLink, Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { EmptyState, ErrorState } from '@/components/ui/feedback'
import { Checkbox, Input, Select } from '@/components/ui/form'
import { PageHeader } from '@/components/ui/page-header'
import { Pagination } from '@/components/ui/pagination'
import { Skeleton } from '@/components/ui/spinner'
import { STATUS_META, TONE_CLASSES } from '@/constants/display'
import { useCurrentUser } from '@/features/auth/use-auth'
import { useDashboardSummary } from '@/features/dashboard/api'
import { cn } from '@/lib/cn'
import { useDebouncedValue } from '@/lib/use-debounced-value'
import type { ApplicationListQuery } from '@/types/api'
import { APPLICATION_STATUSES, type ApplicationStatus } from '@/types/enums'
import { ApplicationsTable } from '../components/applications-table'
import { useApplications } from '../queries'

const SORT_OPTIONS = [
  { value: 'updatedAt:desc', label: 'Recently updated' },
  { value: 'createdAt:desc', label: 'Newest first' },
  { value: 'createdAt:asc', label: 'Oldest first' },
  { value: 'loanAmount:desc', label: 'Amount: high to low' },
  { value: 'loanAmount:asc', label: 'Amount: low to high' },
] as const

type SortValue = (typeof SORT_OPTIONS)[number]['value']

function parseStatuses(value: string | null): ApplicationStatus[] {
  if (!value) return []
  return value.split(',').filter((s): s is ApplicationStatus => APPLICATION_STATUSES.includes(s as ApplicationStatus))
}

export function ApplicationsPage() {
  const user = useCurrentUser()
  const isCustomer = user.role === 'CUSTOMER'
  const canBeAssigned = user.role === 'OPS' || user.role === 'CREDIT'
  const [params, setParams] = useSearchParams()

  // URL is the single source of truth for filters
  const statuses = parseStatuses(params.get('status'))
  const page = Math.max(1, Number(params.get('page')) || 1)
  const sort = (SORT_OPTIONS.some((o) => o.value === params.get('sort')) ? params.get('sort') : 'updatedAt:desc') as SortValue
  const assignedToMe = params.get('mine') === '1'

  const [searchInput, setSearchInput] = useState(params.get('q') ?? '')
  const search = useDebouncedValue(searchInput.trim(), 300)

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
    pageSize: 10,
    sort,
    status: statuses.length ? statuses : undefined,
    search: search || undefined,
    assignedToMe: assignedToMe || undefined,
  }
  const { data, isPending, isError, error, refetch, isFetching } = useApplications(query)
  const summary = useDashboardSummary()

  const toggleStatus = (status: ApplicationStatus) => {
    const next = statuses.includes(status) ? statuses.filter((s) => s !== status) : [...statuses, status]
    update({ status: next.length ? next.join(',') : null })
  }

  const hasFilters = statuses.length > 0 || Boolean(search) || assignedToMe

  return (
    <div className="animate-fade-in">
      <PageHeader
        title={isCustomer ? 'My applications' : 'Applications'}
        description={isCustomer ? 'Track the status of every loan you have applied for.' : 'Review, filter and act on loan applications.'}
        actions={
          isCustomer && (
            <ButtonLink to="/applications/new" leftIcon={<FilePlus2 className="size-4" />}>
              Apply for a loan
            </ButtonLink>
          )
        }
      />

      <Card>
        <div className="space-y-4 border-b border-slate-100 p-4 sm:p-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
              <Input
                type="search"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder={isCustomer ? 'Search by application ID' : 'Search by application ID or applicant name'}
                className="pl-9"
                aria-label="Search applications"
              />
            </div>
            <div className="flex items-center gap-3">
              {canBeAssigned && (
                <label className="flex cursor-pointer items-center gap-2 text-sm whitespace-nowrap text-slate-700">
                  <Checkbox checked={assignedToMe} onChange={(e) => update({ mine: e.target.checked ? '1' : null })} />
                  Assigned to me
                </label>
              )}
              <Select value={sort} onChange={(e) => update({ sort: e.target.value }, false)} aria-label="Sort by" className="w-auto">
                {SORT_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </Select>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Filter by status">
            {APPLICATION_STATUSES.map((status) => {
              const meta = STATUS_META[status]
              const active = statuses.includes(status)
              const count = summary.data?.byStatus[status]
              return (
                <button
                  key={status}
                  type="button"
                  onClick={() => toggleStatus(status)}
                  aria-pressed={active}
                  className={cn(
                    'inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition-colors',
                    active ? 'border-brand-600 bg-brand-700 text-white' : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:bg-slate-50',
                  )}
                >
                  <span className={cn('size-1.5 rounded-full', active ? 'bg-white' : TONE_CLASSES[meta.tone].dot)} aria-hidden="true" />
                  {meta.label}
                  {count !== undefined && <span className={cn('tabular', active ? 'text-brand-100' : 'text-slate-400')}>{count}</span>}
                </button>
              )
            })}
            {hasFilters && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  setSearchInput('')
                  update({ status: null, q: null, mine: null })
                }}
                leftIcon={<X className="size-3.5" />}
              >
                Clear filters
              </Button>
            )}
          </div>
        </div>

        <div className={cn('transition-opacity', isFetching && !isPending && 'opacity-60')} aria-busy={isFetching}>
          {isPending ? (
            <TableSkeleton />
          ) : isError ? (
            <ErrorState message={error.message} onRetry={() => void refetch()} />
          ) : data.data.length === 0 ? (
            hasFilters ? (
              <EmptyState icon={Search} title="No matching applications" description="Try removing a filter or searching for something else." />
            ) : (
              <EmptyState
                icon={Inbox}
                title={isCustomer ? 'You have not applied yet' : 'No applications yet'}
                description={isCustomer ? 'Apply for a loan in a few minutes and track it here.' : 'New applications will appear here.'}
                action={isCustomer && <ButtonLink to="/applications/new">Apply for a loan</ButtonLink>}
              />
            )
          ) : (
            <>
              <ApplicationsTable rows={data.data} showAssignee={!isCustomer} />
              <Pagination meta={data.meta} onPageChange={(p) => update({ page: String(p) }, false)} />
            </>
          )}
        </div>
      </Card>
    </div>
  )
}

function TableSkeleton() {
  return (
    <div className="divide-y divide-slate-100" aria-label="Loading applications">
      {Array.from({ length: 6 }, (_, i) => (
        <div key={i} className="flex items-center gap-6 px-5 py-4">
          <Skeleton className="h-4 w-32" />
          <Skeleton className="h-4 w-40" />
          <Skeleton className="ml-auto h-4 w-24" />
          <Skeleton className="h-6 w-36 rounded-full" />
        </div>
      ))}
    </div>
  )
}
