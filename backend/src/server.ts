import { createApp } from './app.js'
import { env } from './config/env.js'
import { prisma } from './db.js'
import { logger } from './logger.js'

const server = createApp().listen(env.PORT, () => {
  logger.info(`LoanFlow API listening on http://localhost:${env.PORT}/api/v1 (${env.NODE_ENV})`)
})

async function shutdown(signal: string) {
  logger.info(`${signal} received, shutting down`)
  server.close(async () => {
    await prisma.$disconnect()
    process.exit(0)
  })
  setTimeout(() => process.exit(1), 10_000).unref()
}

process.on('SIGTERM', () => void shutdown('SIGTERM'))
process.on('SIGINT', () => void shutdown('SIGINT'))
