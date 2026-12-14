import { Router, type Request, type Response } from 'express'
import multer from 'multer'
import { promisify } from 'node:util'
import { prisma } from '../../db.js'
import { DOCUMENT_TYPES, type DocumentType } from '../../domain/enums.js'
import { LIMITS, reviewDocumentSchema } from '../../domain/schemas.js'
import { UPLOAD_ALLOWED_STATUSES } from '../../domain/workflow.js'
import { errors, HttpError } from '../../http/errors.js'
import { isUuid, ok, validate } from '../../http/helpers.js'
import { currentUser } from '../../middleware/auth.js'
import { findVisibleApplication } from '../applications/service.js'
import { documentInclude, toDocument } from '../applications/serializers.js'
import { detectMimeType } from './file-type.js'

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: LIMITS.file.maxBytes, files: 1, fields: 5 },
})
const parseUpload = promisify(upload.single('file')) as (req: Request, res: Response) => Promise<void>

/** Mounted at /applications/:id/documents */
export const documentRouter = Router({ mergeParams: true })

documentRouter.get('/', async (req, res) => {
  const app = await findVisibleApplication(appId(req), currentUser(req))
  ok(res, app.documents.map(toDocument))
})

documentRouter.post('/', async (req, res) => {
  const user = currentUser(req)
  const app = await findVisibleApplication(appId(req), user)
  if (user.role !== 'CUSTOMER') throw errors.forbidden()
  if (!UPLOAD_ALLOWED_STATUSES.includes(app.status)) {
    throw errors.invalidTransition('Documents can no longer be uploaded for this application')
  }

  // Parse the multipart body only after the cheap checks pass
  await parseUpload(req, res)
  const docType = req.body?.docType as unknown
  const file = req.file

  const details = []
  if (typeof docType !== 'string' || !DOCUMENT_TYPES.includes(docType as DocumentType)) {
    details.push({ field: 'docType', message: 'Select a valid document type' })
  }
  if (!file || file.size === 0) details.push({ field: 'file', message: 'Choose a file to upload' })
  if (details.length || !file) throw errors.validation(details)

  const detected = detectMimeType(file.buffer)
  if (!detected || !(LIMITS.file.mimeTypes as readonly string[]).includes(file.mimetype)) {
    throw new HttpError(415, 'UNSUPPORTED_FILE_TYPE', 'Only PDF, JPG and PNG files are allowed')
  }

  const doc = await prisma.document.create({
    data: {
      applicationId: app.id,
      docType: docType as DocumentType,
      fileName: sanitizeFileName(file.originalname),
      mimeType: detected,
      sizeBytes: file.size,
      status: 'UPLOADED',
      file: { create: { content: new Uint8Array(file.buffer) } },
    },
    include: documentInclude,
  })
  ok(res, toDocument(doc), 201)
})

documentRouter.get('/:docId/download', async (req, res) => {
  const app = await findVisibleApplication(appId(req), currentUser(req))
  const doc = isUuid(req.params.docId)
    ? await prisma.document.findFirst({ where: { id: req.params.docId, applicationId: app.id }, include: { file: true } })
    : null
  if (!doc?.file) throw errors.notFound('Document')

  const content = Buffer.from(doc.file.content)
  res.set({
    'Content-Type': doc.mimeType,
    'Content-Length': String(content.length),
    'Content-Disposition': `inline; filename="${doc.fileName.replace(/"/g, '')}"; filename*=UTF-8''${encodeURIComponent(doc.fileName)}`,
    'Cache-Control': 'private, no-store',
  })
  res.end(content)
})

documentRouter.patch('/:docId', async (req, res) => {
  const user = currentUser(req)
  const app = await findVisibleApplication(appId(req), user)
  if (user.role !== 'OPS') throw errors.forbidden()

  const doc = app.documents.find((d) => d.id === req.params.docId)
  if (!doc) throw errors.notFound('Document')
  if (app.status !== 'UNDER_OPS_REVIEW') {
    throw errors.invalidTransition('Documents can only be reviewed while the application is under operations review')
  }
  if (app.assignedOpsId !== user.id) throw errors.guard('This application is assigned to another operations executive')

  const input = validate(reviewDocumentSchema, req.body)
  const updated = await prisma.document.update({
    where: { id: doc.id },
    data: { status: input.status, remarks: input.remarks?.trim() || null, verifiedById: user.id, verifiedAt: new Date() },
    include: documentInclude,
  })
  ok(res, toDocument(updated))
})

/** Keep the user's file name for display, minus path parts and control characters. */
function sanitizeFileName(name: string): string {
  const base = Buffer.from(name, 'latin1').toString('utf8').split(/[\\/]/).pop() ?? 'document'
  const clean = base.replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, 255)
  return clean || 'document'
}

/** The parent route's `:id` (merged params). */
function appId(req: Request): string | undefined {
  return (req.params as { id?: string }).id
}
