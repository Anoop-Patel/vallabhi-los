import { Router } from 'express'
import { rateLimit } from 'express-rate-limit'
import { env } from '../../config/env.js'
import { prisma } from '../../db.js'
import { loginSchema, registerSchema } from '../../domain/schemas.js'
import { HttpError } from '../../http/errors.js'
import { ok, validate } from '../../http/helpers.js'
import { currentUser, issueToken } from '../../middleware/auth.js'
import { isUniqueViolation } from '../../prisma-errors.js'
import { toUser } from '../users/serializers.js'
import { DUMMY_HASH, hashPassword, verifyPassword } from './password.js'

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: env.LOGIN_RATE_LIMIT,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  handler: (_req, res) => {
    res.status(429).json({
      error: { code: 'TOO_MANY_REQUESTS', message: 'Too many sign-in attempts. Please wait a few minutes and try again.' },
    })
  },
})

const emailTaken = (message: string) =>
  new HttpError(409, 'EMAIL_ALREADY_EXISTS', message, [{ field: 'email', message: 'Email is already in use' }])

/** Public: register (customers only) and login. */
export const authRouter = Router()

authRouter.post('/register', async (req, res) => {
  const input = validate(registerSchema, req.body)
  const existing = await prisma.user.findUnique({ where: { email: input.email }, select: { id: true } })
  if (existing) throw emailTaken('An account with this email already exists')

  try {
    const row = await prisma.user.create({
      data: { name: input.name, email: input.email, phone: input.phone, role: 'CUSTOMER', passwordHash: await hashPassword(input.password) },
    })
    ok(res, { token: issueToken(row), user: toUser(row) }, 201)
  } catch (error) {
    if (isUniqueViolation(error)) throw emailTaken('An account with this email already exists')
    throw error
  }
})

authRouter.post('/login', loginLimiter, async (req, res) => {
  const input = validate(loginSchema, req.body)
  const row = await prisma.user.findUnique({ where: { email: input.email } })
  const valid = await verifyPassword(input.password, row?.passwordHash ?? DUMMY_HASH)
  // Same message for unknown email and wrong password: don't reveal which accounts exist
  if (!row || !valid) throw new HttpError(401, 'INVALID_CREDENTIALS', 'Incorrect email or password')
  if (!row.isActive) throw new HttpError(403, 'ACCOUNT_DISABLED', 'Your account has been deactivated. Contact the administrator.')
  ok(res, { token: issueToken(row), user: toUser(row) })
})

/** Authenticated: the current user. */
export const meRouter = Router()

meRouter.get('/me', (req, res) => ok(res, currentUser(req)))
