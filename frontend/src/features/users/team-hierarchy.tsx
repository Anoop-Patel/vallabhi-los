import { useMemo, useState } from 'react'
import { AlertTriangle, Building2, CheckCircle2, ChevronDown, ChevronRight, ListTree, Network, Search, UserPlus, type LucideIcon } from 'lucide-react'
import { Card, CardBody, CardHeader } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/form'
import { IconTile } from '@/components/ui/icon-tile'
import { SegmentedControl } from '@/components/ui/segmented'
import { Avatar } from '@/components/ui/avatar'
import { Badge } from '@/components/ui/badge'
import { ROLE_LABEL } from '@/constants/display'
import { cn } from '@/lib/cn'
import { formatDate } from '@/lib/format'
import type { Role, StaffRole } from '@/types/enums'
import type { User } from '@/types/models'
import { DEPARTMENT_ORDER, ROLE_META } from './role-meta'

type Directory = { staff: Record<StaffRole, User[]>; customers: { total: number; active: number } }
type Selection = { kind: 'root' } | { kind: 'dept'; role: Role } | { kind: 'user'; user: User }

interface Issue {
  tone: 'warning' | 'danger'
  title: string
  detail: string
}

/** Access review: gaps an admin should look at. Derived from the directory only. */
function findIssues(dir: Directory): Issue[] {
  const issues: Issue[] = []
  for (const role of ['OPS', 'CREDIT'] as const) {
    const active = dir.staff[role].filter((u) => u.isActive).length
    if (active === 0) issues.push({ tone: 'danger', title: `No active ${ROLE_META[role].department.toLowerCase()} staff`, detail: `Applications cannot move past this stage.` })
    else if (active === 1) issues.push({ tone: 'warning', title: `${ROLE_META[role].department} has one active person`, detail: 'Single point of failure for leave or absence.' })
  }
  const admins = dir.staff.ADMIN.filter((u) => u.isActive).length
  if (admins <= 1) issues.push({ tone: 'warning', title: 'Only one active admin', detail: 'Add a second admin so access can still be managed.' })
  for (const role of ['ADMIN', 'OPS', 'CREDIT'] as const) {
    for (const u of dir.staff[role].filter((x) => !x.isActive)) {
      issues.push({ tone: 'warning', title: `${u.name} is inactive`, detail: `${ROLE_LABEL[role]} account kept for audit history. Remove the role if no longer needed.` })
    }
  }
  return issues
}

export function TeamHierarchy({ directory, onAddUser, onEditUser }: { directory: Directory; onAddUser: (role: StaffRole) => void; onEditUser: (user: User) => void }) {
  const [mode, setMode] = useState<'list' | 'chart'>('list')
  const [query, setQuery] = useState('')
  const [selection, setSelection] = useState<Selection>({ kind: 'root' })
  const [collapsed, setCollapsed] = useState<Set<Role>>(new Set(['CUSTOMER']))
  const issues = useMemo(() => findIssues(directory), [directory])

  const q = query.trim().toLowerCase()
  const match = (u: User) => !q || u.name.toLowerCase().includes(q) || u.email.toLowerCase().includes(q)
  const totalStaff = Object.values(directory.staff).reduce((n, list) => n + list.length, 0)

  const toggle = (role: Role) =>
    setCollapsed((prev) => {
      const next = new Set(prev)
      if (next.has(role)) next.delete(role)
      else next.add(role)
      return next
    })

  return (
    <div className="grid gap-5 xl:grid-cols-12">
      <Card className="min-w-0 xl:col-span-8">
        <div className="flex flex-col gap-3 border-b border-slate-100 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
          <div className="flex items-center gap-3">
            <IconTile icon={Network} tone="dark" />
            <div>
              <h2 className="text-[15px] font-semibold text-slate-900">Organisation structure</h2>
              <p className="text-xs text-slate-500">Departments follow roles. Select a node to see details.</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
              <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Find a person" aria-label="Find a person" className="h-9 w-44 rounded-full pl-9 text-[13px]" />
            </div>
            <SegmentedControl
              label="Hierarchy view"
              size="sm"
              value={mode}
              onChange={setMode}
              options={[
                { value: 'list', label: 'List', icon: ListTree },
                { value: 'chart', label: 'Chart', icon: Network },
              ]}
            />
          </div>
        </div>

        {mode === 'list' ? (
          <div role="tree" aria-label="Organisation" className="p-3 sm:p-4">
            <TreeRow
              level={0}
              icon={Building2}
              tone="dark"
              title="Vallabhi Capital"
              subtitle={`${totalStaff} staff · ${directory.customers.total} customers`}
              selected={selection.kind === 'root'}
              onSelect={() => setSelection({ kind: 'root' })}
              expanded
            />
            <div className="relative ml-[22px] border-l border-dashed border-slate-200 pl-4">
              {DEPARTMENT_ORDER.map((role) => {
                const meta = ROLE_META[role]
                const members = role === 'CUSTOMER' ? [] : directory.staff[role]
                const visible = members.filter(match)
                const open = !collapsed.has(role) || (q !== '' && visible.length > 0)
                if (q && role !== 'CUSTOMER' && visible.length === 0) return null
                const count = role === 'CUSTOMER' ? directory.customers.total : members.length
                const active = role === 'CUSTOMER' ? directory.customers.active : members.filter((m) => m.isActive).length
                return (
                  <div key={role} className="pt-2">
                    <TreeRow
                      level={1}
                      icon={meta.icon}
                      tone={meta.tone}
                      title={meta.department}
                      subtitle={`${active} of ${count} active`}
                      selected={selection.kind === 'dept' && selection.role === role}
                      onSelect={() => setSelection({ kind: 'dept', role })}
                      expanded={open}
                      onToggle={() => toggle(role)}
                      badge={count === 0 || active === 0 ? <Badge tone="danger" size="sm">Unstaffed</Badge> : undefined}
                    />
                    {open && (
                      <div role="group" className="relative ml-[22px] border-l border-dashed border-slate-200 pl-4">
                        {role === 'CUSTOMER' ? (
                          <p className="py-2.5 pl-2 text-[13px] text-slate-500">
                            {directory.customers.total} self-registered customers. Manage them from the List view.
                          </p>
                        ) : (
                          visible.map((user) => (
                            <div key={user.id} className="pt-1.5">
                              <TreeRow
                                level={2}
                                avatar={user.name}
                                title={user.name}
                                subtitle={user.email}
                                muted={!user.isActive}
                                selected={selection.kind === 'user' && selection.user.id === user.id}
                                onSelect={() => setSelection({ kind: 'user', user })}
                                badge={!user.isActive ? <Badge tone="neutral" size="sm">Inactive</Badge> : undefined}
                              />
                            </div>
                          ))
                        )}
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          </div>
        ) : (
          <OrgChart directory={directory} selection={selection} onSelect={setSelection} match={match} />
        )}
      </Card>

      <div className="space-y-5 xl:col-span-4">
        <DetailsPanel directory={directory} selection={selection} onAddUser={onAddUser} onEditUser={onEditUser} />
        <Card>
          <CardHeader
            eyebrow="Access review"
            title={issues.length ? `${issues.length} item${issues.length > 1 ? 's' : ''} to review` : 'No issues found'}
            icon={<IconTile icon={issues.length ? AlertTriangle : CheckCircle2} tone={issues.length ? 'amber' : 'emerald'} />}
          />
          {issues.length > 0 ? (
            <ul className="space-y-2 px-4 pb-4">
              {issues.map((issue) => (
                <li
                  key={issue.title}
                  className={cn('rounded-xl border px-3.5 py-2.5', issue.tone === 'danger' ? 'border-rose-200 bg-rose-50/60' : 'border-amber-200 bg-amber-50/60')}
                >
                  <p className={cn('text-[13px] font-semibold', issue.tone === 'danger' ? 'text-rose-800' : 'text-amber-900')}>{issue.title}</p>
                  <p className="mt-0.5 text-xs text-slate-600">{issue.detail}</p>
                </li>
              ))}
            </ul>
          ) : (
            <p className="px-5 pb-5 text-sm text-slate-500">Every department has more than one active person.</p>
          )}
        </Card>
      </div>
    </div>
  )
}

function TreeRow({
  level,
  icon,
  tone,
  avatar,
  title,
  subtitle,
  selected,
  onSelect,
  expanded,
  onToggle,
  badge,
  muted,
}: {
  level: 0 | 1 | 2
  icon?: LucideIcon
  tone?: Parameters<typeof IconTile>[0]['tone']
  avatar?: string
  title: string
  subtitle: string
  selected: boolean
  onSelect: () => void
  expanded?: boolean
  onToggle?: () => void
  badge?: React.ReactNode
  muted?: boolean
}) {
  return (
    <div
      role="treeitem"
      aria-level={level + 1}
      aria-selected={selected}
      aria-expanded={onToggle ? expanded : undefined}
      className={cn(
        'group relative flex items-center gap-3 rounded-2xl border px-3 py-2.5 transition-all',
        selected ? 'border-brand-300 bg-brand-50/60 ring-2 ring-brand-100' : 'border-transparent hover:border-slate-200 hover:bg-slate-50/80',
      )}
    >
      {level > 0 && <span className="absolute top-1/2 -left-4 w-4 border-t border-dashed border-slate-200" aria-hidden="true" />}
      {onToggle ? (
        <button type="button" onClick={onToggle} className="rounded-md p-0.5 text-slate-400 hover:bg-slate-200/60 hover:text-slate-700" aria-label={expanded ? `Collapse ${title}` : `Expand ${title}`}>
          {expanded ? <ChevronDown className="size-4" /> : <ChevronRight className="size-4" />}
        </button>
      ) : (
        level > 0 && <span className="w-5" aria-hidden="true" />
      )}
      <button type="button" onClick={onSelect} className="flex min-w-0 flex-1 items-center gap-3 text-left focus-visible:outline-none">
        {avatar ? <Avatar name={avatar} size="md" muted={muted} /> : icon && <IconTile icon={icon} tone={tone} size={level === 0 ? 'md' : 'sm'} />}
        <span className="min-w-0 flex-1">
          <span className={cn('block truncate text-sm font-semibold', muted ? 'text-slate-500' : 'text-slate-900')}>{title}</span>
          <span className="block truncate text-xs text-slate-500">{subtitle}</span>
        </span>
      </button>
      {badge}
      <span className="tabular shrink-0 rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-500">L{level}</span>
    </div>
  )
}

function OrgChart({ directory, selection, onSelect, match }: { directory: Directory; selection: Selection; onSelect: (s: Selection) => void; match: (u: User) => boolean }) {
  return (
    <div className="overflow-x-auto p-6">
      <div className="org-tree min-w-max">
        <ul>
          <li>
            <ChartNode
              title="Vallabhi Capital"
              subtitle="Head office"
              icon={Building2}
              tone="dark"
              selected={selection.kind === 'root'}
              onClick={() => onSelect({ kind: 'root' })}
            />
            <ul>
              {DEPARTMENT_ORDER.map((role) => {
                const meta = ROLE_META[role]
                const members = role === 'CUSTOMER' ? [] : directory.staff[role].filter(match)
                return (
                  <li key={role}>
                    <ChartNode
                      title={meta.department}
                      subtitle={role === 'CUSTOMER' ? `${directory.customers.total} customers` : `${members.length} people`}
                      icon={meta.icon}
                      tone={meta.tone}
                      selected={selection.kind === 'dept' && selection.role === role}
                      onClick={() => onSelect({ kind: 'dept', role })}
                    />
                    {members.length > 0 && (
                      <div className="mt-3 w-52 space-y-1.5">
                        {members.map((user) => (
                          <button
                            key={user.id}
                            type="button"
                            onClick={() => onSelect({ kind: 'user', user })}
                            className={cn(
                              'flex w-full items-center gap-2 rounded-xl border bg-white px-2.5 py-2 text-left transition',
                              selection.kind === 'user' && selection.user.id === user.id ? 'border-brand-300 ring-2 ring-brand-100' : 'border-slate-200 hover:border-slate-300',
                            )}
                          >
                            <Avatar name={user.name} size="xs" muted={!user.isActive} />
                            <span className={cn('truncate text-xs font-medium', user.isActive ? 'text-slate-800' : 'text-slate-400 line-through')}>{user.name}</span>
                          </button>
                        ))}
                      </div>
                    )}
                  </li>
                )
              })}
            </ul>
          </li>
        </ul>
      </div>
    </div>
  )
}

function ChartNode({
  title,
  subtitle,
  icon,
  tone,
  selected,
  onClick,
}: {
  title: string
  subtitle: string
  icon: LucideIcon
  tone: Parameters<typeof IconTile>[0]['tone']
  selected: boolean
  onClick: () => void
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        'flex w-52 items-center gap-3 rounded-2xl border bg-white p-3 text-left shadow-card transition',
        selected ? 'border-brand-300 ring-2 ring-brand-100' : 'border-slate-200 hover:-translate-y-0.5 hover:shadow-pop',
      )}
    >
      <IconTile icon={icon} tone={tone} size="sm" />
      <span className="min-w-0">
        <span className="block truncate text-sm font-semibold text-slate-900">{title}</span>
        <span className="block truncate text-xs text-slate-500">{subtitle}</span>
      </span>
    </button>
  )
}

function DetailsPanel({
  directory,
  selection,
  onAddUser,
  onEditUser,
}: {
  directory: Directory
  selection: Selection
  onAddUser: (role: StaffRole) => void
  onEditUser: (user: User) => void
}) {
  if (selection.kind === 'user') {
    const { user } = selection
    const meta = ROLE_META[user.role]
    return (
      <Card>
        <CardBody className="space-y-4">
          <div className="flex items-center gap-3">
            <Avatar name={user.name} size="lg" muted={!user.isActive} />
            <div className="min-w-0">
              <p className="truncate font-semibold text-slate-900">{user.name}</p>
              <p className="truncate text-sm text-slate-500">{user.email}</p>
            </div>
          </div>
          <dl className="grid grid-cols-2 gap-3 text-sm">
            <Detail label="Role" value={ROLE_LABEL[user.role]} />
            <Detail label="Department" value={meta.department} />
            <Detail label="Status" value={user.isActive ? 'Active' : 'Inactive'} />
            <Detail label="Joined" value={formatDate(user.createdAt)} />
          </dl>
          <p className="rounded-xl bg-slate-50 px-3.5 py-3 text-[13px] text-slate-600">{meta.summary}</p>
          <Button variant="secondary" className="w-full" onClick={() => onEditUser(user)}>
            Edit access
          </Button>
        </CardBody>
      </Card>
    )
  }

  if (selection.kind === 'dept') {
    const { role } = selection
    const meta = ROLE_META[role]
    const members = role === 'CUSTOMER' ? [] : directory.staff[role]
    return (
      <Card>
        <CardHeader eyebrow="Department · L1" title={meta.department} icon={<IconTile icon={meta.icon} tone={meta.tone} />} />
        <CardBody className="space-y-4 pt-0">
          <p className="text-[13px] text-slate-600">{meta.summary}</p>
          <dl className="grid grid-cols-2 gap-3 text-sm">
            <Detail label="People" value={String(role === 'CUSTOMER' ? directory.customers.total : members.length)} />
            <Detail label="Active" value={String(role === 'CUSTOMER' ? directory.customers.active : members.filter((m) => m.isActive).length)} />
          </dl>
          {role !== 'CUSTOMER' ? (
            <Button className="w-full" leftIcon={<UserPlus className="size-4" />} onClick={() => onAddUser(role)}>
              Add user here
            </Button>
          ) : (
            <p className="text-xs text-slate-500">Customers register themselves from the sign-up page.</p>
          )}
        </CardBody>
      </Card>
    )
  }

  const totalStaff = Object.values(directory.staff).reduce((n, list) => n + list.length, 0)
  return (
    <Card>
      <CardHeader eyebrow="Organisation · L0" title="Vallabhi Capital" icon={<IconTile icon={Building2} tone="dark" />} />
      <CardBody className="space-y-4 pt-0">
        <dl className="grid grid-cols-2 gap-3 text-sm">
          <Detail label="Departments" value="4" />
          <Detail label="Staff" value={String(totalStaff)} />
          <Detail label="Customers" value={String(directory.customers.total)} />
          <Detail label="Active customers" value={String(directory.customers.active)} />
        </dl>
        <p className="text-xs text-slate-500">Select a department to add someone to it, or a person to change their access.</p>
      </CardBody>
    </Card>
  )
}

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-slate-200/80 px-3 py-2.5">
      <dt className="text-[11px] font-semibold tracking-[0.06em] text-slate-400 uppercase">{label}</dt>
      <dd className="mt-0.5 truncate font-semibold text-slate-900">{value}</dd>
    </div>
  )
}
