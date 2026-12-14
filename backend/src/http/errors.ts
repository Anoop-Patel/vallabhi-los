import type { ApiErrorDetail } from '../domain/api.js'
import type { ErrorCode } from '../domain/enums.js'

/** An error that maps to the contract's error envelope (docs/api-contract.md §1.2). */
export class HttpError extends Error {
  constructor(
    readonly status: number,
    readonly code: ErrorCode,
    message: string,
    readonly details?: ApiErrorDetail[],
  ) {
    super(message)
  }
}

export const errors = {
  unauthenticated: () => new HttpError(401, 'UNAUTHENTICATED', 'Your session has expired. Please sign in again.'),
  accountDisabled: () => new HttpError(403, 'ACCOUNT_DISABLED', 'Your account has been deactivated. Contact the administrator.'),
  forbidden: (message = 'You do not have permission to perform this action') => new HttpError(403, 'FORBIDDEN', message),
  notFound: (what = 'Resource') => new HttpError(404, 'NOT_FOUND', `${what} not found`),
  validation: (details: ApiErrorDetail[], message = 'Request validation failed') =>
    new HttpError(400, 'VALIDATION_ERROR', message, details),
  invalidTransition: (message: string) => new HttpError(409, 'INVALID_TRANSITION', message),
  guard: (message: string, details?: ApiErrorDetail[]) => new HttpError(422, 'GUARD_FAILED', message, details),
}
