import type { NextFunction, Request, Response } from 'express'
import multer from 'multer'
import { Prisma } from '../generated/prisma/client.js'
import { HttpError } from '../http/errors.js'
import { logger } from '../logger.js'

function send(res: Response, error: HttpError) {
  res.status(error.status).json({
    error: { code: error.code, message: error.message, ...(error.details && { details: error.details }) },
  })
}

export function notFoundHandler(req: Request, res: Response) {
  send(res, new HttpError(404, 'NOT_FOUND', `Route ${req.method} ${req.path} not found`))
}

/** Turns every thrown error into the contract's error envelope. Never leaks stack traces. */
export function errorHandler(error: unknown, req: Request, res: Response, _next: NextFunction) {
  if (error instanceof HttpError) return send(res, error)

  if (error instanceof multer.MulterError) {
    if (error.code === 'LIMIT_FILE_SIZE') return send(res, new HttpError(413, 'FILE_TOO_LARGE', 'File must be 5 MB or smaller'))
    return send(res, new HttpError(400, 'VALIDATION_ERROR', 'Invalid upload', [{ field: error.field ?? 'file', message: error.message }]))
  }

  // Malformed JSON body from express.json()
  if (error instanceof SyntaxError && 'body' in error) {
    return send(res, new HttpError(400, 'VALIDATION_ERROR', 'Request validation failed', [{ field: '_', message: 'Body must be valid JSON' }]))
  }
  if (typeof error === 'object' && error && 'type' in error && error.type === 'entity.too.large') {
    return send(res, new HttpError(413, 'FILE_TOO_LARGE', 'Request body is too large'))
  }

  if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2025') {
    return send(res, new HttpError(404, 'NOT_FOUND', 'Resource not found'))
  }

  req.log?.error({ err: error }, 'Unhandled error')
  if (!req.log) logger.error({ err: error }, 'Unhandled error')
  send(res, new HttpError(500, 'INTERNAL_ERROR', 'Something went wrong. Please try again.'))
}
