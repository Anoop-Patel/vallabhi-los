import { createContext, use } from 'react'
import type { AuthResult } from '@/types/api'
import type { Role } from '@/types/enums'
import type { User } from '@/types/models'

export interface AuthContextValue {
  user: User | null
  /** True only while restoring a session from a stored token. */
  isRestoring: boolean
  signIn: (result: AuthResult) => void
  signOut: () => void
  hasRole: (...roles: Role[]) => boolean
}

export const AuthContext = createContext<AuthContextValue | null>(null)

export const ME_QUERY_KEY = ['auth', 'me'] as const

export function useAuth(): AuthContextValue {
  const context = use(AuthContext)
  if (!context) throw new Error('useAuth must be used inside <AuthProvider>')
  return context
}

/** For components that render only inside authenticated routes. */
export function useCurrentUser(): User {
  const { user } = useAuth()
  if (!user) throw new Error('useCurrentUser called outside an authenticated route')
  return user
}
