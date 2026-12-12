import { useState } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation } from '@tanstack/react-query'
import { Link, useLocation, useNavigate } from 'react-router'
import { ArrowRight, Eye, EyeOff } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Alert } from '@/components/ui/feedback'
import { Field, Input } from '@/components/ui/form'
import { DEMO_ACCOUNTS } from '@/constants/demo-accounts'
import { ROLE_SHORT_LABEL } from '@/constants/display'
import { getErrorMessage } from '@/lib/api-error'
import { cn } from '@/lib/cn'
import { loginSchema, type LoginInput } from '@/schemas'
import { authApi } from '../api'
import { useAuth } from '../use-auth'
import { AuthLayout } from './auth-layout'

export function LoginPage() {
  const { signIn } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const redirectTo = (location.state as { from?: string } | null)?.from ?? '/dashboard'
  const [showPassword, setShowPassword] = useState(false)

  const form = useForm<LoginInput>({ resolver: zodResolver(loginSchema), defaultValues: { email: '', password: '' } })
  const login = useMutation({
    mutationFn: authApi.login,
    onSuccess: (result) => {
      signIn(result)
      navigate(redirectTo, { replace: true })
    },
  })

  const onSubmit = form.handleSubmit((values) => login.mutate(values))
  const selectedEmail = useWatch({ control: form.control, name: 'email' })

  return (
    <AuthLayout
      title="Sign in"
      subtitle={
        <>
          New customer?{' '}
          <Link to="/register" className="font-medium text-brand-700 hover:underline">
            Create an account
          </Link>
        </>
      }
    >
      <form onSubmit={onSubmit} className="space-y-5" noValidate>
        {login.isError && <Alert tone="danger">{getErrorMessage(login.error)}</Alert>}

        <Field label="Email" error={form.formState.errors.email?.message}>
          {(a) => <Input {...a} type="email" autoComplete="email" placeholder="you@example.com" {...form.register('email')} />}
        </Field>

        <Field label="Password" error={form.formState.errors.password?.message}>
          {(a) => (
            <div className="relative">
              <Input
                {...a}
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                className="pr-10"
                {...form.register('password')}
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                className="absolute inset-y-0 right-0 flex items-center px-3 text-slate-400 hover:text-slate-600"
                aria-label={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
              </button>
            </div>
          )}
        </Field>

        <Button type="submit" size="lg" className="w-full" loading={login.isPending}>
          Sign in
          <ArrowRight className="size-4" />
        </Button>
      </form>

      <section className="mt-10" aria-labelledby="demo-heading">
        <div className="flex items-center gap-3">
          <div className="h-px flex-1 bg-slate-200" />
          <h2 id="demo-heading" className="text-xs font-medium tracking-wide text-slate-500 uppercase">
            Demo accounts
          </h2>
          <div className="h-px flex-1 bg-slate-200" />
        </div>
        <p className="mt-3 text-center text-xs text-slate-500">Click an account to fill in its credentials.</p>
        <ul className="mt-4 grid gap-2 sm:grid-cols-2">
          {DEMO_ACCOUNTS.map((account) => {
            const selected = selectedEmail === account.email
            return (
              <li key={account.email}>
                <button
                  type="button"
                  onClick={() => {
                    form.reset({ email: account.email, password: account.password })
                    login.reset()
                  }}
                  className={cn(
                    'w-full rounded-lg border px-3 py-2.5 text-left transition-colors',
                    selected ? 'border-brand-400 bg-brand-50 ring-1 ring-brand-400' : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50',
                  )}
                  aria-pressed={selected}
                >
                  <span className="flex items-center justify-between gap-2">
                    <span className="text-sm font-medium text-slate-900">{account.name}</span>
                    <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[11px] font-medium text-slate-600">
                      {ROLE_SHORT_LABEL[account.role]}
                    </span>
                  </span>
                  <span className="mt-0.5 block text-xs text-slate-500">{account.description}</span>
                </button>
              </li>
            )
          })}
        </ul>
      </section>
    </AuthLayout>
  )
}
