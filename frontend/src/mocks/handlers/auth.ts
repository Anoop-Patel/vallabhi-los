import { http } from 'msw'
import { loginSchema, registerSchema } from '@/schemas'
import { db, newId } from '../server/db'
import { authenticate, handle, HttpError, issueToken, ok, readJson, validate } from '../server/http'
import { toUser } from '../server/serializers'
import { API } from './base'

export const authHandlers = [
  http.post(
    `${API}/auth/register`,
    handle(async ({ request }) => {
      const input = validate(registerSchema, await readJson(request))
      if (db.state.users.some((u) => u.email === input.email)) {
        throw new HttpError(409, 'EMAIL_ALREADY_EXISTS', 'An account with this email already exists', [
          { field: 'email', message: 'An account with this email already exists' },
        ])
      }
      const user = db.transaction((draft) => {
        const record = {
          id: newId(),
          ...input,
          role: 'CUSTOMER' as const,
          isActive: true,
          createdAt: new Date().toISOString(),
        }
        draft.users.push(record)
        return record
      })
      return ok({ token: issueToken(user), user: toUser(user) }, 201)
    }),
  ),

  http.post(
    `${API}/auth/login`,
    handle(async ({ request }) => {
      const input = validate(loginSchema, await readJson(request))
      const user = db.state.users.find((u) => u.email === input.email)
      // Same message for unknown email and wrong password: don't reveal which accounts exist
      if (!user || user.password !== input.password) {
        throw new HttpError(401, 'INVALID_CREDENTIALS', 'Incorrect email or password')
      }
      if (!user.isActive) {
        throw new HttpError(403, 'ACCOUNT_DISABLED', 'Your account has been deactivated. Contact the administrator.')
      }
      return ok({ token: issueToken(user), user: toUser(user) })
    }),
  ),

  http.get(
    `${API}/auth/me`,
    handle(({ request }) => ok(toUser(authenticate(request)))),
  ),

  http.get(
    `${API}/health`,
    handle(() => ok({ status: 'ok' })),
  ),
]
