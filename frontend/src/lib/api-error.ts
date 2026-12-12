import { isAxiosError } from 'axios'
import type { ApiErrorBody, ApiErrorDetail } from '@/types/api'
import type { ErrorCode } from '@/types/enums'

/**
 * Every failed request is normalised into an ApiError, so UI code never has to
 * know about axios or inspect raw responses.
 */
export class ApiError extends Error {
  readonly code: ErrorCode | 'NETWORK_ERROR'
  readonly status: number
  readonly details: ApiErrorDetail[]

  constructor(params: {
    code: ApiError['code']
    status: number
    message: string
    details?: ApiErrorDetail[]
  }) {
    super(params.message)
    this.name = 'ApiError'
    this.code = params.code
    this.status = params.status
    this.details = params.details ?? []
  }

  /** Map of field path → message, for showing server validation errors on form fields. */
  fieldErrors(): Record<string, string> {
    return Object.fromEntries(this.details.map((d) => [d.field, d.message]))
  }
}

function isApiErrorBody(value: unknown): value is ApiErrorBody {
  return (
    typeof value === 'object' &&
    value !== null &&
    'error' in value &&
    typeof (value as ApiErrorBody).error?.code === 'string'
  )
}

export function toApiError(error: unknown): ApiError {
  if (error instanceof ApiError) return error

  if (isAxiosError(error)) {
    const body = error.response?.data
    if (error.response && isApiErrorBody(body)) {
      return new ApiError({
        code: body.error.code,
        status: error.response.status,
        message: body.error.message,
        details: body.error.details,
      })
    }
    if (!error.response) {
      return new ApiError({
        code: 'NETWORK_ERROR',
        status: 0,
        message: 'Cannot reach the server. Check your connection and try again.',
      })
    }
    return new ApiError({
      code: 'INTERNAL_ERROR',
      status: error.response.status,
      message: 'Something went wrong on our side. Please try again.',
    })
  }

  return new ApiError({
    code: 'INTERNAL_ERROR',
    status: 0,
    message: error instanceof Error ? error.message : 'Unexpected error',
  })
}

export function getErrorMessage(error: unknown): string {
  return toApiError(error).message
}
