/**
 * Typed access to build-time environment variables (Vite inlines them at build time).
 * A bad configuration is reported at startup (see main.tsx) instead of
 * producing confusing runtime errors later.
 */
const useMocks = import.meta.env.VITE_USE_MOCKS === 'true'
const apiUrl = (import.meta.env.VITE_API_URL ?? '').replace(/\/+$/, '')

/** Set when the build is misconfigured; main.tsx shows it instead of the app. */
export const configError =
  !useMocks && !apiUrl ? 'VITE_API_URL is required when VITE_USE_MOCKS is not "true"' : null

export const env = {
  /** Base URL including /api/v1. With mocks on, requests stay same-origin. */
  apiUrl: useMocks ? '/api/v1' : apiUrl,
  useMocks,
  isDev: import.meta.env.DEV,
} as const
