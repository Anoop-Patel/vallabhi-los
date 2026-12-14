import type { NextFunction, Request, Response } from 'express'
import jwt from 'jsonwebtoken'
import { env } from '../config/env.js'
import { prisma } from '../db.js'
import type { Role } from '../domain/enums.js'
import type { User } from '../domain/models.js'
import { errors } from '../http/errors.js'
import { toUser } from '../modules/users/serializers.js'

interface TokenPayload {
  sub: string
  role: Role
}

export function issueToken(user: Pick<User, 'id' | 'role'>): string {
  return jwt.sign({ role: user.role }, env.JWT_SECRET, {
    subject: user.id,
    expiresIn: env.JWT_EXPIRES_IN as jwt.SignOptions['expiresIn'],
    algorithm: 'HS256',
  })
}

/**
 * Verifies the bearer token and loads the user on every request, so a
 * deactivated account or a role change takes effect immediately rather than
 * when the token expires.
 */
export async function authenticate(req: Request, _res: Response, next: NextFunction) {
  const header = req.headers.authorization ?? ''
  const token = header.startsWith('Bearer ') ? header.slice(7).trim() : ''
  if (!token) throw errors.unauthenticated()

  let payload: TokenPayload
  try {
    payload = jwt.verify(token, env.JWT_SECRET, { algorithms: ['HS256'] }) as TokenPayload
  } catch {
    throw errors.unauthenticated()
  }

  const row = payload.sub ? await prisma.user.findUnique({ where: { id: payload.sub } }).catch(() => null) : null
  if (!row) throw errors.unauthenticated()
  if (!row.isActive) throw errors.accountDisabled()
  req.user = toUser(row)
  next()
}

/** Role gate for a whole route. Business rules that depend on the record stay in the service. */
export function authorize(...roles: Role[]) {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (!req.user || !roles.includes(req.user.role)) throw errors.forbidden()
    next()
  }
}

/** The authenticated user; only call after `authenticate`. */
export function currentUser(req: Request): User {
  if (!req.user) throw errors.unauthenticated()
  return req.user
}
