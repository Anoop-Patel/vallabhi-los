import cors from 'cors'
import express from 'express'
import helmet from 'helmet'
import { pinoHttp } from 'pino-http'
import { randomUUID } from 'node:crypto'
import { env } from './config/env.js'
import { logger } from './logger.js'
import { authenticate } from './middleware/auth.js'
import { errorHandler, notFoundHandler } from './middleware/error-handler.js'
import { applicationRouter } from './modules/applications/routes.js'
import { authRouter, meRouter } from './modules/auth/routes.js'
import { dashboardRouter } from './modules/dashboard/routes.js'
import { documentRouter } from './modules/documents/routes.js'
import { userRouter } from './modules/users/routes.js'
import { prisma } from './db.js'

export function createApp() {
  const app = express()
  app.disable('x-powered-by')
  // Render / Vercel sit behind one proxy: needed for correct client IPs in rate limiting
  app.set('trust proxy', 1)

  app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }))
  app.use(
    cors({
      origin: (origin, callback) => callback(null, !origin || env.corsOrigins.includes(origin)),
      exposedHeaders: ['Content-Disposition'],
      maxAge: 600,
    }),
  )
  app.use(express.json({ limit: '100kb' }))
  app.use(
    pinoHttp({
      logger,
      genReqId: (req, res) => {
        const id = (req.headers['x-request-id'] as string | undefined) ?? randomUUID()
        res.setHeader('X-Request-Id', id)
        return id
      },
      autoLogging: { ignore: (req) => req.url === '/api/v1/health' },
    }),
  )

  const api = express.Router()

  api.get('/health', async (_req, res) => {
    await prisma.$queryRaw`SELECT 1`
    res.json({ data: { status: 'ok' } })
  })
  api.use('/auth', authRouter)

  // Everything below requires a valid token
  api.use(authenticate)
  api.use('/auth', meRouter)
  api.use('/applications', applicationRouter)
  api.use('/applications/:id/documents', documentRouter)
  api.use('/dashboard', dashboardRouter)
  api.use('/users', userRouter)

  app.use('/api/v1', api)
  app.use(notFoundHandler)
  app.use(errorHandler)
  return app
}
