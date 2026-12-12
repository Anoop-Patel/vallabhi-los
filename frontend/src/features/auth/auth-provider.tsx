import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { SESSION_EXPIRED_EVENT } from '@/lib/api-client'
import { tokenStorage } from '@/lib/token-storage'
import type { AuthResult } from '@/types/api'
import { authApi } from './api'
import { AuthContext, ME_QUERY_KEY, type AuthContextValue } from './use-auth'

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient()
  const [token, setToken] = useState(() => tokenStorage.get())

  // The server is the source of truth for who the user is and their role.
  const meQuery = useQuery({
    queryKey: ME_QUERY_KEY,
    queryFn: authApi.me,
    enabled: Boolean(token),
    staleTime: 5 * 60_000,
    retry: false,
  })

  const signIn = useCallback(
    ({ token: newToken, user }: AuthResult) => {
      tokenStorage.set(newToken)
      queryClient.clear()
      queryClient.setQueryData(ME_QUERY_KEY, user)
      setToken(newToken)
    },
    [queryClient],
  )

  const signOut = useCallback(() => {
    tokenStorage.clear()
    setToken(null)
    queryClient.clear()
  }, [queryClient])

  // A 401 from any request ends the session (event raised by the API client).
  useEffect(() => {
    const onExpired = () => {
      setToken(null)
      queryClient.clear()
      toast.error('Your session has expired. Please sign in again.')
    }
    window.addEventListener(SESSION_EXPIRED_EVENT, onExpired)
    return () => window.removeEventListener(SESSION_EXPIRED_EVENT, onExpired)
  }, [queryClient])

  // A stored token the server rejects (e.g. deactivated account) is discarded.
  const sessionRejected = meQuery.isError
  useEffect(() => {
    if (sessionRejected) tokenStorage.clear()
  }, [sessionRejected])

  const user = token && !sessionRejected ? (meQuery.data ?? null) : null
  const isRestoring = Boolean(token) && meQuery.isPending

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      isRestoring,
      signIn,
      signOut,
      hasRole: (...roles) => (user ? roles.includes(user.role) : false),
    }),
    [user, isRestoring, signIn, signOut],
  )

  return <AuthContext value={value}>{children}</AuthContext>
}
