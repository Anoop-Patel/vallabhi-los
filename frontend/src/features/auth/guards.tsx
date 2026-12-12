import type { ReactNode } from 'react'
import { Navigate, Outlet, useLocation } from 'react-router'
import { ShieldAlert } from 'lucide-react'
import { ButtonLink } from '@/components/ui/button'
import { EmptyState } from '@/components/ui/feedback'
import { FullPageSpinner } from '@/components/ui/spinner'
import type { Role } from '@/types/enums'
import { useAuth } from './use-auth'

/**
 * Route guards are a UX layer only: they keep users out of screens they can't
 * use. Real enforcement is on the API (every endpoint checks role + ownership).
 */
export function RequireAuth() {
  const { user, isRestoring } = useAuth()
  const location = useLocation()

  if (isRestoring) return <FullPageSpinner label="Restoring session" />
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />
  return <Outlet />
}

export function RequireRole({ roles, children }: { roles: Role[]; children?: ReactNode }) {
  const { hasRole } = useAuth()
  if (!hasRole(...roles)) return <Forbidden />
  return children ?? <Outlet />
}

export function PublicOnly() {
  const { user, isRestoring } = useAuth()
  if (isRestoring) return <FullPageSpinner />
  if (user) return <Navigate to="/dashboard" replace />
  return <Outlet />
}

export function Forbidden() {
  return (
    <EmptyState
      icon={ShieldAlert}
      title="You don't have access to this page"
      description="Your role doesn't include permission for this area. If you think this is a mistake, contact your administrator."
      action={<ButtonLink to="/dashboard">Go to dashboard</ButtonLink>}
      className="py-24"
    />
  )
}
