import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation } from '@tanstack/react-query'
import { Link, useNavigate } from 'react-router'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Alert } from '@/components/ui/feedback'
import { Field, Input } from '@/components/ui/form'
import { applyServerErrors } from '@/lib/form-errors'
import { registerSchema, type RegisterInput } from '@/schemas'
import { authApi } from '../api'
import { useAuth } from '../use-auth'
import { AuthLayout } from './auth-layout'

const FIELDS = ['name', 'email', 'phone', 'password'] as const

export function RegisterPage() {
  const { signIn } = useAuth()
  const navigate = useNavigate()
  const form = useForm<RegisterInput>({
    resolver: zodResolver(registerSchema),
    defaultValues: { name: '', email: '', phone: '', password: '' },
  })
  const { errors } = form.formState
  const [formError, setFormError] = useState<string | null>(null)

  const register = useMutation({
    mutationFn: authApi.register,
    onSuccess: (result) => {
      signIn(result)
      toast.success(`Welcome, ${result.user.name.split(' ')[0]}!`)
      navigate('/dashboard', { replace: true })
    },
    onMutate: () => setFormError(null),
    onError: (error) => setFormError(applyServerErrors(error, form.setError, FIELDS)),
  })

  return (
    <AuthLayout
      title="Create your account"
      subtitle={
        <>
          Already registered?{' '}
          <Link to="/login" className="font-medium text-brand-700 hover:underline">
            Sign in
          </Link>
        </>
      }
    >
      <form onSubmit={form.handleSubmit((values) => register.mutate(values))} className="space-y-5" noValidate>
        {formError && <Alert tone="danger">{formError}</Alert>}

        <Field label="Full name" required error={errors.name?.message}>
          {(a) => <Input {...a} autoComplete="name" placeholder="As on your PAN card" {...form.register('name')} />}
        </Field>
        <Field label="Email" required error={errors.email?.message}>
          {(a) => <Input {...a} type="email" autoComplete="email" {...form.register('email')} />}
        </Field>
        <Field label="Mobile number" required error={errors.phone?.message} hint="10-digit Indian mobile number">
          {(a) => <Input {...a} type="tel" inputMode="numeric" maxLength={10} autoComplete="tel-national" {...form.register('phone')} />}
        </Field>
        <Field label="Password" required error={errors.password?.message} hint="At least 8 characters, with a letter and a number">
          {(a) => <Input {...a} type="password" autoComplete="new-password" {...form.register('password')} />}
        </Field>

        <Button type="submit" size="lg" className="w-full" loading={register.isPending}>
          Create account
        </Button>
        <p className="text-center text-xs text-slate-500">
          Staff accounts are created by an administrator.
        </p>
      </form>
    </AuthLayout>
  )
}
