import type { FieldValues, Path, UseFormSetError } from 'react-hook-form'
import { toApiError } from './api-error'

/**
 * Put server-side validation messages on the matching form fields.
 * Returns the general message if no field could be matched.
 */
export function applyServerErrors<T extends FieldValues>(
  error: unknown,
  setError: UseFormSetError<T>,
  knownFields: readonly string[],
): string | null {
  const apiError = toApiError(error)
  let matched = false
  for (const detail of apiError.details) {
    if (knownFields.includes(detail.field)) {
      setError(detail.field as Path<T>, { type: 'server', message: detail.message })
      matched = true
    }
  }
  return matched ? null : apiError.message
}
