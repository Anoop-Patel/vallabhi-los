import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router'
import { CalendarDays, Filter, List, Network, Pencil, Search, ShieldCheck, UserPlus, Users } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { EmptyState, ErrorState } from '@/components/ui/feedback'
import { Input, Switch } from '@/components/ui/form'
import { PageHeader } from '@/components/ui/page-header'
import { Pagination } from '@/components/ui/pagination'
import { Skeleton } from '@/components/ui/spinner'
import { SegmentedControl } from '@/components/ui/segmented'
import { SelectMenu } from '@/components/ui/select-menu'
import { DataTable, TableSkeleton, type Column } from '@/components/ui/data-table'
import { Avatar } from '@/components/ui/avatar'
import { Badge, Chip } from '@/components/ui/badge'
import { ROLE_LABEL, type Tone } from '@/constants/display'
import { useCurrentUser } from '@/features/auth/use-auth'
import { getErrorMessage } from '@/lib/api-error'
import { formatDate } from '@/lib/format'
import { useDebouncedValue } from '@/lib/use-debounced-value'
import type { Role, StaffRole } from '@/types/enums'
import type { User } from '@/types/models'
import { useTeamDirectory, useUpdateUser, useUsers } from './api'
import { DEPARTMENT_ORDER, ROLE_META } from './role-meta'
import { CreateUserDialog, EditUserDialog } from './user-dialogs'
import { TeamHierarchy } from './team-hierarchy'
import { RolesMatrix } from './roles-matrix'
import { DepartmentCard } from './department-card'

type View = 'list' | 'hierarchy' | 'roles'
const VIEWS: View[] = ['list', 'hierarchy', 'roles']
const ROLE_TONE: Record<Role, Tone> = { CUSTOMER: 'neutral', OPS: 'info', CREDIT: 'progress', ADMIN: 'brand' }

export function UsersPage() {
  const [params, setParams] = useSearchParams()
  const view = (VIEWS.includes(params.get('view') as View) ? params.get('view') : 'list') as View
  const creating = params.get('new') === '1'
  const [createRole, setCreateRole] = useState<StaffRole>('OPS')
  const [editing, setEditing] = useState<User | null>(null)
  const [roleFilter, setRoleFilter] = useState<RoleTab>('ALL')
  const directory = useTeamDirectory()

  const setParam = (key: string, value: string | null) =>
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev)
        if (value === null) next.delete(key)
        else next.set(key, value)
        return next
      },
      { replace: true },
    )

  const openCreate = (role: StaffRole = 'OPS') => {
    setCreateRole(role)
    setParam('new', '1')
  }

  return (
    <div className="animate-rise space-y-5">
      <PageHeader
        icon={Users}
        title="Team & access"
        description="Staff accounts, departments and what each role is allowed to do."
        actions={
          <>
            <SegmentedControl
              label="View"
              value={view}
              onChange={(v) => setParam('view', v === 'list' ? null : v)}
              options={[
                { value: 'list', label: 'List', icon: List },
                { value: 'hierarchy', label: 'Hierarchy', icon: Network },
                { value: 'roles', label: 'Roles', icon: ShieldCheck },
              ]}
            />
            <Button onClick={() => openCreate()} leftIcon={<UserPlus className="size-4" />}>
              Add team member
            </Button>
          </>
        }
      />

      {/* Department summary (the Roles view has its own role cards) */}
      {view !== 'roles' && (
        <section aria-label="Departments" className="stagger grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {DEPARTMENT_ORDER.map((role) => {
            if (directory.isPending) return <Skeleton key={role} className="h-44 rounded-2xl" />
            const members = role === 'CUSTOMER' ? [] : directory.staff[role]
            const total = role === 'CUSTOMER' ? directory.customers.total : members.length
            const active = role === 'CUSTOMER' ? directory.customers.active : members.filter((u) => u.isActive).length
            return (
              <DepartmentCard
                key={role}
                role={role}
                members={members}
                total={total}
                active={active}
                selected={view === 'list' && roleFilter === role}
                onClick={() => {
                  setRoleFilter(roleFilter === role && view === 'list' ? 'ALL' : role)
                  if (view !== 'list') setParam('view', null)
                }}
              />
            )
          })}
        </section>
      )}

      {directory.error ? (
        <Card>
          <ErrorState message={getErrorMessage(directory.error)} onRetry={directory.refetch} />
        </Card>
      ) : view === 'list' ? (
        <UserList key={roleFilter} directory={directory} onEdit={setEditing} role={roleFilter} onRoleChange={setRoleFilter} />
      ) : view === 'hierarchy' ? (
        directory.isPending ? (
          <Skeleton className="h-96 rounded-2xl" />
        ) : (
          <TeamHierarchy directory={directory} onAddUser={openCreate} onEditUser={setEditing} />
        )
      ) : (
        <RolesMatrix directory={directory} />
      )}

      <CreateUserDialog open={creating} defaultRole={createRole} onClose={() => setParam('new', null)} />
      {editing && <EditUserDialog key={editing.id} user={editing} onClose={() => setEditing(null)} />}
    </div>
  )
}

type RoleTab = Role | 'ALL'

function UserList({
  directory,
  onEdit,
  role,
  onRoleChange,
}: {
  directory: ReturnType<typeof useTeamDirectory>
  onEdit: (u: User) => void
  role: RoleTab
  onRoleChange: (role: RoleTab) => void
}) {
  const me = useCurrentUser()
  const update = useUpdateUser()
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState<'any' | 'true' | 'false'>('any')
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(10)
  const debouncedSearch = useDebouncedValue(search.trim())

  const { data, isPending, isError, error, refetch, isFetching } = useUsers({
    page,
    pageSize,
    search: debouncedSearch || undefined,
    role: role === 'ALL' ? undefined : role,
    isActive: status === 'any' ? undefined : status === 'true',
  })

  const counts: Record<RoleTab, number | undefined> = directory.isPending
    ? { ALL: undefined, ADMIN: undefined, OPS: undefined, CREDIT: undefined, CUSTOMER: undefined }
    : {
        ADMIN: directory.staff.ADMIN.length,
        OPS: directory.staff.OPS.length,
        CREDIT: directory.staff.CREDIT.length,
        CUSTOMER: directory.customers.total,
        ALL: directory.staff.ADMIN.length + directory.staff.OPS.length + directory.staff.CREDIT.length + directory.customers.total,
      }

  const toggleActive = (user: User, next: boolean) =>
    update.mutate(
      { id: user.id, body: { isActive: next } },
      {
        onSuccess: () => toast.success(`${user.name} ${next ? 'activated' : 'deactivated'}`),
        onError: (e) => toast.error(getErrorMessage(e)),
      },
    )

  const columns = useMemo<Column<User>[]>(
    () => [
      {
        id: 'user',
        header: 'User',
        cell: (u) => (
          <span className="flex items-center gap-3">
            <Avatar name={u.name} muted={!u.isActive} />
            <span className="min-w-0">
              <span className="block truncate font-semibold text-slate-900">
                {u.name}
                {u.id === me.id && <span className="ml-1.5 text-xs font-normal text-slate-400">(you)</span>}
              </span>
              <span className="block truncate text-xs text-slate-500">{u.email}</span>
            </span>
          </span>
        ),
      },
      {
        id: 'role',
        header: 'Role',
        cell: (u) => (
          <Badge tone={ROLE_TONE[u.role]} icon={ROLE_META[u.role].icon} size="sm">
            {ROLE_LABEL[u.role]}
          </Badge>
        ),
      },
      { id: 'dept', header: 'Department', minWidth: 'xl', cell: (u) => <span className="text-slate-600">{ROLE_META[u.role].department}</span> },
      { id: 'phone', header: 'Mobile', minWidth: 'lg', cell: (u) => <span className="tabular text-slate-600">{u.phone}</span> },
      {
        id: 'status',
        header: 'Active',
        cell: (u) => (
          <span className="flex items-center gap-2.5" onClick={(e) => e.stopPropagation()}>
            <Switch checked={u.isActive} onChange={(next) => toggleActive(u, next)} disabled={u.id === me.id || update.isPending} label={`${u.name} active`} />
            <span className={u.isActive ? 'text-xs font-medium text-emerald-700' : 'text-xs text-slate-400'}>{u.isActive ? 'Active' : 'Inactive'}</span>
          </span>
        ),
      },
      {
        id: 'joined',
        header: 'Joined',
        minWidth: 'md',
        cell: (u) => <Chip icon={<CalendarDays className="size-3 text-slate-400" />}>{formatDate(u.createdAt)}</Chip>,
      },
      {
        id: 'actions',
        header: '',
        align: 'right',
        cell: (u) => (
          <Button
            variant="ghost"
            size="sm"
            onClick={(e) => {
              e.stopPropagation()
              onEdit(u)
            }}
            leftIcon={<Pencil className="size-3.5" />}
          >
            Edit<span className="sr-only"> {u.name}</span>
          </Button>
        ),
      },
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps -- toggleActive is stable enough per render
    [me.id, update.isPending, onEdit],
  )

  const reset = (fn: () => void) => {
    fn()
    setPage(1)
  }

  return (
    <Card className="overflow-visible">
      <div className="flex flex-col gap-3 p-4 sm:p-5 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <SelectMenu<RoleTab>
            variant="pill"
            aria-label="Filter by role"
            leadingIcon={Filter}
            value={role}
            onChange={(v) => reset(() => onRoleChange(v))}
            searchable={false}
            className="h-10 w-full sm:w-60"
            menuClassName="w-72"
            options={[
              { value: 'ALL', label: 'All departments', count: counts.ALL },
              ...DEPARTMENT_ORDER.map((r) => ({ value: r as RoleTab, label: ROLE_META[r].department, description: ROLE_LABEL[r], icon: ROLE_META[r].icon, count: counts[r] })),
            ]}
          />
        </div>
        <div className="flex items-center gap-2">
          <div className="relative min-w-0 flex-1 sm:w-64 sm:flex-none">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
            <Input
              type="search"
              value={search}
              onChange={(e) => reset(() => setSearch(e.target.value))}
              placeholder="Search name or email"
              className="h-10 rounded-full pl-10"
              aria-label="Search users"
            />
          </div>
          <SelectMenu
            variant="pill"
            aria-label="Filter by status"
            value={status}
            onChange={(v) => reset(() => setStatus(v))}
            className="h-10"
            options={[
              { value: 'any', label: 'Any status' },
              { value: 'true', label: 'Active', dot: 'bg-emerald-500' },
              { value: 'false', label: 'Inactive', dot: 'bg-slate-400' },
            ]}
          />
        </div>
      </div>

      {isPending ? (
        <TableSkeleton cols={5} />
      ) : isError ? (
        <ErrorState message={error.message} onRetry={() => void refetch()} />
      ) : data.data.length === 0 ? (
        <div className="border-t border-slate-100">
          <EmptyState icon={Users} title="No users found" description="Try a different search or filter." />
        </div>
      ) : (
        <>
          <DataTable caption="Users" columns={columns} rows={data.data} rowKey={(u) => u.id} onRowClick={onEdit} loading={isFetching} />
          <Pagination
            meta={data.meta}
            noun="users"
            onPageChange={setPage}
            onPageSizeChange={(size) => {
              setPageSize(size)
              setPage(1)
            }}
          />
        </>
      )}
    </Card>
  )
}
