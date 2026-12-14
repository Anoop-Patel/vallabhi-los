import type { User } from './domain/models.js'

declare global {
  namespace Express {
    interface Request {
      /** Set by `authenticate`; always present on protected routes. */
      user?: User
    }
  }
}

export {}
