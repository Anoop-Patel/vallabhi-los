import type { Response } from 'express'
import type { ZodType } from 'zod'
import type { ApiErrorDetail, PageMeta } from '../domain/api.js'
import { errors } from './errors.js'

export function ok<T>(res: Response, data: T, status = 200) {
  res.status(status).json({ data })
}

export function okList<T>(res: Response, data: T[], meta: PageMeta) {
  res.json({ data, meta })
}

export function validate<T>(schema: ZodType<T>, input: unknown): T {
  const result = schema.safeParse(input ?? {})
  if (!result.success) {
    throw errors.validation(result.error.issues.map((i) => ({ field: i.path.join('.') || '_', message: i.message })))
  }
  return result.data
}

type Query = Record<string, unknown>

/** First value of a query parameter as a trimmed string, or undefined. */
export function queryString(query: Query, key: string): string | undefined {
  const raw = query[key]
  const value = Array.isArray(raw) ? raw[0] : raw
  return typeof value === 'string' && value.trim() !== '' ? value.trim() : undefined
}

export function readPagination(query: Query) {
  const page = Number(queryString(query, 'page') ?? 1)
  const pageSize = Number(queryString(query, 'pageSize') ?? 10)
  const details: ApiErrorDetail[] = []
  if (!Number.isInteger(page) || page < 1) details.push({ field: 'page', message: 'Must be an integer ≥ 1' })
  if (!Number.isInteger(pageSize) || pageSize < 1 || pageSize > 50)
    details.push({ field: 'pageSize', message: 'Must be an integer between 1 and 50' })
  if (details.length) throw errors.validation(details)
  return { page, pageSize, skip: (page - 1) * pageSize, take: pageSize }
}

export function pageMeta(page: number, pageSize: number, total: number): PageMeta {
  return { page, pageSize, total, totalPages: Math.max(1, Math.ceil(total / pageSize)) }
}

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/

/** `YYYY-MM-DD` query value → UTC midnight, or a validation error. */
export function queryDate(query: Query, key: string): Date | undefined {
  const value = queryString(query, key)
  if (value === undefined) return undefined
  const date = new Date(`${value}T00:00:00.000Z`)
  if (!DATE_RE.test(value) || Number.isNaN(date.getTime())) {
    throw errors.validation([{ field: key, message: 'Use the format YYYY-MM-DD' }])
  }
  return date
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/** Ids are UUIDs; anything else can't exist, so it's a 404 rather than a database error. */
export function isUuid(value: unknown): value is string {
  return typeof value === 'string' && UUID_RE.test(value)
}
