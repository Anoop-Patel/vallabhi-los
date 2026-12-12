import { useState } from 'react'
import { Controller, useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Dialog } from '@/components/ui/dialog'
import { Alert } from '@/components/ui/feedback'
import { Field, Input, Switch } from '@/components/ui/form'
import { SelectMenu, type SelectOption } from '@/components/ui/select-menu'
import { Avatar } from '@/components/ui/avatar'
import { ROLE_LABEL } from '@/constants/display'
import { useCurrentUser } from '@/features/auth/use-auth'
import { getErrorMessage } from '@/lib/api-error'
import { applyServerErrors } from '@/lib/form-errors'
import { createUserSchema, type CreateUserInput } from '@/schemas'
import { STAFF_ROLES, type Role, type StaffRole } from '@/types/enums'
import type { User } from '@/types/models'
import { useCreateUser, useUpdateUser } from './api'
import { ROLE_META } from './role-meta'

const roleOption = (r: Role): SelectOption<Role> => ({ value: r, label: ROLE_LABEL[r], description: ROLE_META[r].summary, icon: ROLE_META[r].icon })
const STAFF_OPTIONS = STAFF_ROLES.map(roleOption) as SelectOption<StaffRole>[]

const CREATE_FIELDS = ['name', 'email', 'phone', 'role', 'password'] as const

export function CreateUserDialog({ open, onClose, defaultRole = 'OPS' }: { open: boolean; onClose: () => void; defaultRole?: StaffRole }) {
  const create = useCreateUser()
  const [formError, setFormError] = useState<string | null>(null)
  const form = useForm<CreateUserInput>({
    resolver: zodResolver(createUserSchema),
    values: { name: '', email: '', phone: '', role: defaultRole, password: '' },
    resetOptions: { keepDirtyValues: true },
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
      title="Add a team member"
      description="Creates a staff account. Share the temporary password with them securely."
      footer={
        <>
          <Button variant="secondary" onClick={close} disabled={create.isPending}>
            Cancel
          </Button>
          <Button onClick={submit} loading={create.isPending}>
            Create account
          </Button>
        </>
      }
    >
      <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2" noValidate>
        {formError && (
          <Alert tone="danger" className="sm:col-span-2">
            {formError}
          </Alert>
        )}
        <Field label="Role" required error={errors.role?.message} className="sm:col-span-2">
          {(a) => (
            <Controller
              control={form.control}
              name="role"
              render={({ field }) => (
                <SelectMenu {...a} name={field.name} value={field.value} onChange={field.onChange} onBlur={field.onBlur} options={STAFF_OPTIONS} searchable={false} />
              )}
            />
          )}
        </Field>
        <Field label="Full name" required error={errors.name?.message} className="sm:col-span-2">
          {(a) => <Input {...a} placeholder="e.g. Ananya Rao" {...form.register('name')} />}
        </Field>
        <Field label="Work email" required error={errors.email?.message}>
          {(a) => <Input {...a} type="email" placeholder="name@vallabhi.in" {...form.register('email')} />}
        </Field>
        <Field label="Mobile" required error={errors.phone?.message}>
          {(a) => <Input {...a} type="tel" inputMode="numeric" maxLength={10} placeholder="10 digits" {...form.register('phone')} />}
        </Field>
        <Field label="Temporary password" required error={errors.password?.message} hint="8+ characters with a letter and a number" className="sm:col-span-2">
          {(a) => <Input {...a} type="text" autoComplete="new-password" {...form.register('password')} />}
        </Field>
      </form>
    </Dialog>
  )
}

export function EditUserDialog({ user, onClose }: { user: User; onClose: () => void }) {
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
      title="Edit access"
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
        <div className="flex items-center gap-3 rounded-2xl bg-slate-50 p-3">
          <Avatar name={user.name} size="lg" />
          <div className="min-w-0">
            <p className="truncate font-semibold text-slate-900">{user.name}</p>
            <p className="truncate text-sm text-slate-500">{user.email}</p>
          </div>
        </div>
        {error && <Alert tone="danger">{error}</Alert>}
        {isSelf && <Alert tone="info">You can't change your own role or deactivate your own account.</Alert>}
        <Field label="Role" hint={isCustomer ? 'Customer accounts keep the customer role.' : undefined}>
          {(a) => (
            <SelectMenu
              {...a}
              value={role}
              onChange={setRole}
              disabled={isSelf || isCustomer}
              searchable={false}
              options={isCustomer ? [roleOption('CUSTOMER')] : STAFF_OPTIONS}
            />
          )}
        </Field>
        <div className="flex items-center justify-between gap-4 rounded-2xl border border-slate-200 p-4">
          <span>
            <span className="block text-sm font-semibold text-slate-900">Account active</span>
            <span className="block text-xs text-slate-500">Inactive users can't sign in. Their history is kept.</span>
          </span>
          <Switch checked={isActive} onChange={setIsActive} disabled={isSelf} label="Account active" />
        </div>
      </div>
    </Dialog>
  )
}
