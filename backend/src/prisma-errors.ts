import { Prisma } from './generated/prisma/client.js'

/** Unique constraint violation (Postgres 23505 / Prisma P2002). */
export function isUniqueViolation(error: unknown, target?: string): boolean {
  if (!(error instanceof Prisma.PrismaClientKnownRequestError) || error.code !== 'P2002') return false
  if (!target) return true
  return JSON.stringify(error.meta ?? {}).includes(target)
}
