import { Router } from 'express'
import { prisma } from '../../db.js'
import { ROLES, type Role } from '../../domain/enums.js'
import { createUserSchema, updateUserSchema } from '../../domain/schemas.js'
import { errors, HttpError } from '../../http/errors.js'
import { isUuid, ok, okList, pageMeta, queryString, readPagination, validate } from '../../http/helpers.js'
import { authorize, currentUser } from '../../middleware/auth.js'
import { isUniqueViolation } from '../../prisma-errors.js'
import type { Prisma } from '../../generated/prisma/client.js'
import { hashPassword } from '../auth/password.js'
import { toUser } from './serializers.js'

const emailTaken = () =>
  new HttpError(409, 'EMAIL_ALREADY_EXISTS', 'A user with this email already exists', [{ field: 'email', message: 'Email is already in use' }])

/** Admin only: staff directory and account management. No hard delete; users are deactivated. */
export const userRouter = Router()
userRouter.use(authorize('ADMIN'))

userRouter.get('/', async (req, res) => {
  const { page, pageSize, skip, take } = readPagination(req.query)
  const role = queryString(req.query, 'role')
  const isActive = queryString(req.query, 'isActive')
  const search = queryString(req.query, 'search')

  if (role && !ROLES.includes(role as Role)) throw errors.validation([{ field: 'role', message: 'Unknown role' }])
  if (isActive && isActive !== 'true' && isActive !== 'false') {
    throw errors.validation([{ field: 'isActive', message: 'Use true or false' }])
  }

  const where: Prisma.UserWhereInput = {
    ...(role && { role: role as Role }),
    ...(isActive && { isActive: isActive === 'true' }),
    ...(search && {
      OR: [{ name: { contains: search, mode: 'insensitive' } }, { email: { contains: search, mode: 'insensitive' } }],
    }),
  }
  const [rows, total] = await Promise.all([
    prisma.user.findMany({ where, orderBy: [{ createdAt: 'desc' }, { name: 'asc' }], skip, take }),
    prisma.user.count({ where }),
  ])
  okList(res, rows.map(toUser), pageMeta(page, pageSize, total))
})

userRouter.post('/', async (req, res) => {
  const input = validate(createUserSchema, req.body)
  if (await prisma.user.findUnique({ where: { email: input.email }, select: { id: true } })) throw emailTaken()
  try {
    const row = await prisma.user.create({
      data: { name: input.name, email: input.email, phone: input.phone, role: input.role, passwordHash: await hashPassword(input.password) },
    })
    ok(res, toUser(row), 201)
  } catch (error) {
    if (isUniqueViolation(error)) throw emailTaken()
    throw error
  }
})

userRouter.patch('/:id', async (req, res) => {
  const admin = currentUser(req)
  const target = isUuid(req.params.id) ? await prisma.user.findUnique({ where: { id: req.params.id } }) : null
  if (!target) throw errors.notFound('User')

  const input = validate(updateUserSchema, req.body)

  if (target.id === admin.id && (input.isActive === false || (input.role && input.role !== admin.role))) {
    throw errors.guard('You cannot deactivate or change the role of your own account')
  }
  if (input.role && input.role !== target.role && (target.role === 'CUSTOMER' || input.role === 'CUSTOMER')) {
    throw errors.guard('Customer accounts cannot be converted to or from staff roles')
  }

  const row = await prisma.user.update({ where: { id: target.id }, data: input })
  ok(res, toUser(row))
})
