/**
 * Typed access to build-time environment variables.
 * Fails fast at startup instead of producing confusing runtime errors later.
 */
const useMocks = import.meta.env.VITE_USE_MOCKS === 'true'
const apiUrl = (import.meta.env.VITE_API_URL ?? '').replace(/\/+$/, '')

if (!useMocks && !apiUrl) {
  throw new Error('VITE_API_URL is required when VITE_USE_MOCKS is not "true"')
}

export const env = {
  /** Base URL including /api/v1. With mocks on, requests stay same-origin. */
  apiUrl: useMocks ? '/api/v1' : apiUrl,
  useMocks,
  isDev: import.meta.env.DEV,
} as const
