import axios from 'axios'
import { env } from '@/config/env'
import { toApiError } from './api-error'
import { tokenStorage } from './token-storage'

/**
 * Single HTTP client for the whole app.
 * - attaches the bearer token
 * - serialises array query params as comma lists (status=A,B) per the contract
 * - converts every failure into an ApiError
 * - broadcasts session expiry so the auth layer can log out
 */
export const apiClient = axios.create({
  baseURL: env.apiUrl,
  timeout: 20_000,
  paramsSerializer: { serialize: serializeParams },
})

export const SESSION_EXPIRED_EVENT = 'loanflow:session-expired'

apiClient.interceptors.request.use((config) => {
  const token = tokenStorage.get()
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

apiClient.interceptors.response.use(
  (response) => response,
  (error: unknown) => {
    const apiError = toApiError(error)
    // Expired token or account deactivated mid-session: end the session everywhere.
    const sessionEnded = apiError.code === 'UNAUTHENTICATED' || apiError.code === 'ACCOUNT_DISABLED'
    if (sessionEnded && tokenStorage.get()) {
      tokenStorage.clear()
      window.dispatchEvent(new Event(SESSION_EXPIRED_EVENT))
    }
    return Promise.reject(apiError)
  },
)

function serializeParams(params: Record<string, unknown>): string {
  const search = new URLSearchParams()
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === '') continue
    if (Array.isArray(value)) {
      if (value.length) search.set(key, value.join(','))
    } else {
      search.set(key, String(value))
    }
  }
  return search.toString()
}
