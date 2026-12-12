const TOKEN_KEY = 'loanflow.token'

/**
 * JWT persistence. Kept in localStorage for simplicity of the demo; in
 * production an httpOnly, SameSite cookie set by the API is the safer choice
 * (documented in the README).
 */
export const tokenStorage = {
  get: (): string | null => localStorage.getItem(TOKEN_KEY),
  set: (token: string) => localStorage.setItem(TOKEN_KEY, token),
  clear: () => localStorage.removeItem(TOKEN_KEY),
}
