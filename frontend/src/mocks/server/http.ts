/**
 * Request plumbing for the mock API: error responses, auth, validation,
 * pagination. Mirrors the middleware chain the real backend will have.
 */
import { delay, HttpResponse, type HttpResponseResolver } from 'msw'
import { ZodError, type ZodType } from 'zod'
import type { ApiErrorDetail, PageMeta } from '@/types/api'
import type { ErrorCode, Role } from '@/types/enums'
import { db } from './db'
import type { UserRecord } from './types'

export class HttpError extends Error {
  readonly status: number
  readonly code: ErrorCode
  readonly details?: ApiErrorDetail[]

  constructor(status: number, code: ErrorCode, message: string, details?: ApiErrorDetail[]) {
    super(message)
    this.status = status
    this.code = code
    this.details = details
  }
}

export const errors = {
  unauthenticated: () => new HttpError(401, 'UNAUTHENTICATED', 'Your session has expired. Please sign in again.'),
  forbidden: (message = 'You do not have permission to perform this action') => new HttpError(403, 'FORBIDDEN', message),
  notFound: (what = 'Resource') => new HttpError(404, 'NOT_FOUND', `${what} not found`),
  validation: (details: ApiErrorDetail[], message = 'Request validation failed') =>
    new HttpError(400, 'VALIDATION_ERROR', message, details),
}

export function ok<T>(data: T, status = 200) {
  return HttpResponse.json({ data }, { status })
}

export function okList<T>(data: T[], meta: PageMeta) {
  return HttpResponse.json({ data, meta })
}

/**
 * Wrap a resolver: adds realistic latency and turns thrown errors into the
 * contract's error envelope (the backend's global error handler).
 */
type ResolverInfo = Parameters<HttpResponseResolver>[0]

export function handle(resolver: (info: ResolverInfo) => Promise<Response> | Response): HttpResponseResolver {
  return async (info) => {
    await delay(randomLatency())
    try {
      return await resolver(info)
    } catch (error) {
      if (error instanceof HttpError) {
        return HttpResponse.json(
          { error: { code: error.code, message: error.message, ...(error.details && { details: error.details }) } },
          { status: error.status },
        )
      }
      console.error('[mock api] unhandled error', error)
      return HttpResponse.json({ error: { code: 'INTERNAL_ERROR', message: 'Something went wrong' } }, { status: 500 })
    }
  }
}

function randomLatency() {
  return 200 + Math.floor(Math.random() * 350)
}

/* ---------- Validation ---------- */

export function zodDetails(error: ZodError): ApiErrorDetail[] {
  return error.issues.map((issue) => ({ field: issue.path.join('.') || '_', message: issue.message }))
}

export function validate<T>(schema: ZodType<T>, input: unknown): T {
  const result = schema.safeParse(input)
  if (!result.success) throw errors.validation(zodDetails(result.error))
  return result.data
}

export async function readJson(request: Request): Promise<unknown> {
  try {
    return await request.json()
  } catch {
    throw errors.validation([{ field: '_', message: 'Body must be valid JSON' }])
  }
}

/* ---------- Auth ---------- */

const TOKEN_TTL_MS = 24 * 60 * 60 * 1000

/** Mock token: "mock.<base64 payload>". Real backend issues a signed JWT with the same claims. */
export function issueToken(user: UserRecord): string {
  const payload = { sub: user.id, role: user.role, exp: Date.now() + TOKEN_TTL_MS }
  return `mock.${btoa(JSON.stringify(payload))}`
}

export function authenticate(request: Request): UserRecord {
  const header = request.headers.get('Authorization') ?? ''
  const token = header.startsWith('Bearer ') ? header.slice(7) : null
  if (!token?.startsWith('mock.')) throw errors.unauthenticated()

  let payload: { sub?: string; exp?: number }
  try {
    payload = JSON.parse(atob(token.slice(5)))
  } catch {
    throw errors.unauthenticated()
  }
  if (!payload.sub || !payload.exp || payload.exp < Date.now()) throw errors.unauthenticated()

  const user = db.state.users.find((u) => u.id === payload.sub)
  if (!user) throw errors.unauthenticated()
  if (!user.isActive) throw new HttpError(403, 'ACCOUNT_DISABLED', 'Your account has been deactivated. Contact the administrator.')
  return user
}

export function authorize(user: UserRecord, ...roles: Role[]) {
  if (!roles.includes(user.role)) throw errors.forbidden()
}

/* ---------- Pagination ---------- */

export function readPagination(url: URL) {
  const page = Number(url.searchParams.get('page') ?? 1)
  const pageSize = Number(url.searchParams.get('pageSize') ?? 10)
  const details: ApiErrorDetail[] = []
  if (!Number.isInteger(page) || page < 1) details.push({ field: 'page', message: 'Must be an integer ≥ 1' })
  if (!Number.isInteger(pageSize) || pageSize < 1 || pageSize > 50)
    details.push({ field: 'pageSize', message: 'Must be an integer between 1 and 50' })
  if (details.length) throw errors.validation(details)
  return { page, pageSize }
}

export function paginate<T>(items: T[], page: number, pageSize: number): { items: T[]; meta: PageMeta } {
  const total = items.length
  return {
    items: items.slice((page - 1) * pageSize, page * pageSize),
    meta: { page, pageSize, total, totalPages: Math.max(1, Math.ceil(total / pageSize)) },
  }
}
