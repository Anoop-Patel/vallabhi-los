import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Pencil, Search, UserPlus, Users } from 'lucide-react'
import { toast } from 'sonner'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Dialog } from '@/components/ui/dialog'
import { Alert, EmptyState, ErrorState } from '@/components/ui/feedback'
import { Checkbox, Field, Input, Select } from '@/components/ui/form'
import { PageHeader } from '@/components/ui/page-header'
import { Pagination } from '@/components/ui/pagination'
import { Skeleton } from '@/components/ui/spinner'
import { ROLE_LABEL, type Tone } from '@/constants/display'
import { useCurrentUser } from '@/features/auth/use-auth'
import { getErrorMessage } from '@/lib/api-error'
import { applyServerErrors } from '@/lib/form-errors'
import { formatDate, initials } from '@/lib/format'
import { useDebouncedValue } from '@/lib/use-debounced-value'
import { createUserSchema, type CreateUserInput } from '@/schemas'
import { ROLES, STAFF_ROLES, type Role, type StaffRole } from '@/types/enums'
import type { User } from '@/types/models'
import { useCreateUser, useUpdateUser, useUsers } from './api'

const ROLE_TONE: Record<Role, Tone> = { CUSTOMER: 'neutral', OPS: 'info', CREDIT: 'progress', ADMIN: 'brand' }

export function UsersPage() {
  const [search, setSearch] = useState('')
  const [role, setRole] = useState<Role | ''>('')
  const [status, setStatus] = useState<'' | 'true' | 'false'>('')
  const [page, setPage] = useState(1)
  const [creating, setCreating] = useState(false)
  const [editing, setEditing] = useState<User | null>(null)
  const debouncedSearch = useDebouncedValue(search.trim())

  const { data, isPending, isError, error, refetch, isFetching } = useUsers({
    page,
    pageSize: 10,
    search: debouncedSearch || undefined,
    role: role || undefined,
    isActive: status === '' ? undefined : status === 'true',
  })

  return (
    <div className="animate-fade-in">
      <PageHeader
        title="Users"
        description="Manage staff accounts and access. Customers register themselves."
        actions={
          <Button onClick={() => setCreating(true)} leftIcon={<UserPlus className="size-4" />}>
            Add staff user
          </Button>
        }
      />

      <Card>
        <div className="flex flex-col gap-3 border-b border-slate-100 p-4 sm:flex-row sm:p-5">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
            <Input
              type="search"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value)
                setPage(1)
              }}
              placeholder="Search by name or email"
              className="pl-9"
              aria-label="Search users"
            />
          </div>
          <Select
            value={role}
            onChange={(e) => {
              setRole(e.target.value as Role | '')
              setPage(1)
            }}
            aria-label="Filter by role"
            className="sm:w-48"
          >
            <option value="">All roles</option>
            {ROLES.map((r) => (
              <option key={r} value={r}>
                {ROLE_LABEL[r]}
              </option>
            ))}
          </Select>
          <Select
            value={status}
            onChange={(e) => {
              setStatus(e.target.value as '' | 'true' | 'false')
              setPage(1)
            }}
            aria-label="Filter by status"
            className="sm:w-40"
          >
            <option value="">Any status</option>
            <option value="true">Active</option>
            <option value="false">Inactive</option>
          </Select>
        </div>

        <div className={isFetching && !isPending ? 'opacity-60 transition-opacity' : 'transition-opacity'}>
          {isPending ? (
            <div className="space-y-3 p-5">
              {Array.from({ length: 6 }, (_, i) => (
                <Skeleton key={i} className="h-12 w-full" />
              ))}
            </div>
          ) : isError ? (
            <ErrorState message={error.message} onRetry={() => void refetch()} />
          ) : data.data.length === 0 ? (
            <EmptyState icon={Users} title="No users found" description="Try a different search or filter." />
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="min-w-full text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 text-left text-xs font-medium tracking-wide text-slate-500 uppercase">
                      <th scope="col" className="px-5 py-3">User</th>
                      <th scope="col" className="px-5 py-3">Role</th>
                      <th scope="col" className="hidden px-5 py-3 md:table-cell">Phone</th>
                      <th scope="col" className="px-5 py-3">Status</th>
                      <th scope="col" className="hidden px-5 py-3 lg:table-cell">Joined</th>
                      <th scope="col" className="px-5 py-3"><span className="sr-only">Actions</span></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {data.data.map((u) => (
                      <tr key={u.id} className="hover:bg-slate-50">
                        <td className="px-5 py-3">
                          <div className="flex items-center gap-3">
                            <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-slate-100 text-xs font-semibold text-slate-600" aria-hidden="true">
                              {initials(u.name)}
                            </span>
                            <div className="min-w-0">
                              <p className="font-medium text-slate-900">{u.name}</p>
                              <p className="truncate text-xs text-slate-500">{u.email}</p>
                            </div>
                          </div>
                        </td>
                        <td className="px-5 py-3">
                          <Badge tone={ROLE_TONE[u.role]} size="sm">
                            {ROLE_LABEL[u.role]}
                          </Badge>
                        </td>
                        <td className="tabular hidden px-5 py-3 text-slate-600 md:table-cell">{u.phone}</td>
                        <td className="px-5 py-3">
                          <Badge tone={u.isActive ? 'success' : 'neutral'} size="sm">
                            {u.isActive ? 'Active' : 'Inactive'}
                          </Badge>
                        </td>
                        <td className="hidden px-5 py-3 text-slate-500 lg:table-cell">{formatDate(u.createdAt)}</td>
                        <td className="px-5 py-3 text-right">
                          <Button variant="ghost" size="sm" onClick={() => setEditing(u)} leftIcon={<Pencil className="size-3.5" />}>
                            Edit
                            <span className="sr-only"> {u.name}</span>
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <Pagination meta={data.meta} onPageChange={setPage} />
            </>
          )}
        </div>
      </Card>

      <CreateUserDialog open={creating} onClose={() => setCreating(false)} />
      {editing && <EditUserDialog user={editing} onClose={() => setEditing(null)} />}
    </div>
  )
}

const CREATE_FIELDS = ['name', 'email', 'phone', 'role', 'password'] as const

function CreateUserDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const create = useCreateUser()
  const [formError, setFormError] = useState<string | null>(null)
  const form = useForm<CreateUserInput>({
    resolver: zodResolver(createUserSchema),
    defaultValues: { name: '', email: '', phone: '', role: 'OPS', password: '' },
  })
  const { errors } = form.formState

  const close = () => {
    form.reset()
    setFormError(null)
    onClose()
  }

  const submit = form.handleSubmit((values) => {
    setFormError(null)
    create.mutate(values, {
      onSuccess: (user) => {
        toast.success(`${user.name} added as ${ROLE_LABEL[user.role]}`)
        close()
      },
      onError: (e) => setFormError(applyServerErrors(e, form.setError, CREATE_FIELDS)),
    })
  })

  return (
    <Dialog
      open={open}
      onClose={close}
      dismissible={!create.isPending}
      title="Add staff user"
      description="Share the temporary password with the user securely."
      footer={
        <>
          <Button variant="secondary" onClick={close} disabled={create.isPending}>
            Cancel
          </Button>
          <Button onClick={submit} loading={create.isPending}>
            Create user
          </Button>
        </>
      }
    >
      <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2" noValidate>
        {formError && <Alert tone="danger" className="sm:col-span-2">{formError}</Alert>}
        <Field label="Full name" required error={errors.name?.message} className="sm:col-span-2">
          {(a) => <Input {...a} {...form.register('name')} />}
        </Field>
        <Field label="Email" required error={errors.email?.message}>
          {(a) => <Input {...a} type="email" {...form.register('email')} />}
        </Field>
        <Field label="Mobile" required error={errors.phone?.message}>
          {(a) => <Input {...a} type="tel" maxLength={10} {...form.register('phone')} />}
        </Field>
        <Field label="Role" required error={errors.role?.message}>
          {(a) => (
            <Select {...a} {...form.register('role')}>
              {STAFF_ROLES.map((r) => (
                <option key={r} value={r}>
                  {ROLE_LABEL[r]}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <Field label="Temporary password" required error={errors.password?.message} hint="8+ characters, a letter and a number">
          {(a) => <Input {...a} type="text" autoComplete="new-password" {...form.register('password')} />}
        </Field>
      </form>
    </Dialog>
  )
}

function EditUserDialog({ user, onClose }: { user: User; onClose: () => void }) {
  const me = useCurrentUser()
  const update = useUpdateUser()
  const isSelf = me.id === user.id
  const isCustomer = user.role === 'CUSTOMER'
  const [role, setRole] = useState<Role>(user.role)
  const [isActive, setIsActive] = useState(user.isActive)
  const [error, setError] = useState<string | null>(null)

  const changed = role !== user.role || isActive !== user.isActive

  const save = () => {
    setError(null)
    update.mutate(
      { id: user.id, body: { ...(role !== user.role && { role }), ...(isActive !== user.isActive && { isActive }) } },
      {
        onSuccess: () => {
          toast.success(`${user.name} updated`)
          onClose()
        },
        onError: (e) => setError(getErrorMessage(e)),
      },
    )
  }

  return (
    <Dialog
      open
      onClose={onClose}
      dismissible={!update.isPending}
      size="sm"
      title={`Edit ${user.name}`}
      description={user.email}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={update.isPending}>
            Cancel
          </Button>
          <Button onClick={save} loading={update.isPending} disabled={!changed}>
            Save changes
          </Button>
        </>
      }
    >
      <div className="space-y-5">
        {error && <Alert tone="danger">{error}</Alert>}
        {isSelf && <Alert tone="info">You can't change your own role or deactivate your own account.</Alert>}
        <Field label="Role" hint={isCustomer ? 'Customer accounts keep the customer role.' : undefined}>
          {(a) => (
            <Select {...a} value={role} onChange={(e) => setRole(e.target.value as Role)} disabled={isSelf || isCustomer}>
              {(isCustomer ? (['CUSTOMER'] as Role[]) : (STAFF_ROLES as readonly StaffRole[])).map((r) => (
                <option key={r} value={r}>
                  {ROLE_LABEL[r]}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <label className="flex items-start gap-3 rounded-lg border border-slate-200 p-3">
          <Checkbox className="mt-0.5" checked={isActive} onChange={(e) => setIsActive(e.target.checked)} disabled={isSelf} />
          <span>
            <span className="block text-sm font-medium text-slate-900">Active</span>
            <span className="block text-xs text-slate-500">Inactive users can't sign in. Their history is kept.</span>
          </span>
        </label>
      </div>
    </Dialog>
  )
}
