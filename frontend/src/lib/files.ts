import { LIMITS } from '@/schemas'

export const ACCEPTED_FILE_TYPES = '.pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png'

/** Client-side pre-check before upload (the API validates again). */
export function validateFile(file: File): string | null {
  if (!(LIMITS.file.mimeTypes as readonly string[]).includes(file.type)) return 'Only PDF, JPG and PNG files are allowed'
  if (file.size > LIMITS.file.maxBytes) return 'File must be 5 MB or smaller'
  if (file.size === 0) return 'File is empty'
  return null
}
