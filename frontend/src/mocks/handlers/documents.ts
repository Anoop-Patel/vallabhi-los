import { http, HttpResponse } from 'msw'
import { LIMITS, reviewDocumentSchema } from '@/schemas'
import { DOCUMENT_TYPES, type DocumentType } from '@/types/enums'
import { db, fileStore, newId } from '../server/db'
import { authenticate, authorize, errors, handle, HttpError, ok, readJson, validate } from '../server/http'
import { buildSamplePdf } from '../server/sample-pdf'
import { documentsOf, toDocument } from '../server/serializers'
import type { DocumentRecord } from '../server/types'
import { UPLOAD_ALLOWED_STATUSES } from '../server/workflow'
import { findVisibleApplication } from './applications'
import { API } from './base'

export const documentHandlers = [
  http.get(
    `${API}/applications/:id/documents`,
    handle(({ request, params }) => {
      const user = authenticate(request)
      const app = findVisibleApplication(String(params.id), user)
      return ok(documentsOf(app.id).map(toDocument))
    }),
  ),

  http.post(
    `${API}/applications/:id/documents`,
    handle(async ({ request, params }) => {
      const user = authenticate(request)
      const app = findVisibleApplication(String(params.id), user)
      authorize(user, 'CUSTOMER')

      if (!UPLOAD_ALLOWED_STATUSES.includes(app.status)) {
        throw new HttpError(409, 'INVALID_TRANSITION', 'Documents can no longer be uploaded for this application')
      }

      const form = await request.formData()
      const docType = form.get('docType')
      const file = form.get('file')

      const details = []
      if (typeof docType !== 'string' || !DOCUMENT_TYPES.includes(docType as DocumentType)) {
        details.push({ field: 'docType', message: 'Select a valid document type' })
      }
      if (!(file instanceof File) || file.size === 0) details.push({ field: 'file', message: 'Choose a file to upload' })
      if (details.length) throw errors.validation(details)

      const upload = file as File
      if (upload.size > LIMITS.file.maxBytes) throw new HttpError(413, 'FILE_TOO_LARGE', 'File must be 5 MB or smaller')
      if (!(LIMITS.file.mimeTypes as readonly string[]).includes(upload.type)) {
        throw new HttpError(415, 'UNSUPPORTED_FILE_TYPE', 'Only PDF, JPG and PNG files are allowed')
      }

      const record = db.transaction((draft) => {
        const doc: DocumentRecord = {
          id: newId(),
          applicationId: app.id,
          docType: docType as DocumentType,
          fileName: upload.name,
          mimeType: upload.type,
          sizeBytes: upload.size,
          status: 'UPLOADED',
          remarks: null,
          uploadedAt: new Date().toISOString(),
          verifiedById: null,
          verifiedAt: null,
        }
        draft.documents.push(doc)
        return doc
      })
      fileStore.set(record.id, upload)
      return ok(toDocument(record), 201)
    }),
  ),

  http.get(
    `${API}/applications/:id/documents/:docId/download`,
    handle(({ request, params }) => {
      const user = authenticate(request)
      const app = findVisibleApplication(String(params.id), user)
      const doc = db.state.documents.find((d) => d.id === params.docId && d.applicationId === app.id)
      if (!doc) throw errors.notFound('Document')

      const blob =
        fileStore.get(doc.id) ??
        buildSamplePdf([
          'Sample document (mock data)',
          `Application: ${app.applicationNo}`,
          `Applicant: ${app.applicant.fullName}`,
          `Document type: ${doc.docType}`,
          `Original file: ${doc.fileName}`,
          'Seeded document: the real backend streams the stored file.',
        ])
      const isSample = !fileStore.has(doc.id)
      return new HttpResponse(blob, {
        headers: {
          'Content-Type': isSample ? 'application/pdf' : doc.mimeType,
          'Content-Disposition': `inline; filename="${isSample ? doc.fileName.replace(/\.\w+$/, '.pdf') : doc.fileName}"`,
        },
      })
    }),
  ),

  http.patch(
    `${API}/applications/:id/documents/:docId`,
    handle(async ({ request, params }) => {
      const user = authenticate(request)
      const app = findVisibleApplication(String(params.id), user)
      authorize(user, 'OPS')

      const doc = db.state.documents.find((d) => d.id === params.docId && d.applicationId === app.id)
      if (!doc) throw errors.notFound('Document')
      if (app.status !== 'UNDER_OPS_REVIEW') {
        throw new HttpError(409, 'INVALID_TRANSITION', 'Documents can only be reviewed while the application is under operations review')
      }
      if (app.assignedOpsId !== user.id) {
        throw new HttpError(422, 'GUARD_FAILED', 'This application is assigned to another operations executive')
      }

      const input = validate(reviewDocumentSchema, await readJson(request))
      const updated = db.transaction((draft) => {
        const target = draft.documents.find((d) => d.id === doc.id)!
        target.status = input.status
        target.remarks = input.remarks?.trim() || null
        target.verifiedById = user.id
        target.verifiedAt = new Date().toISOString()
        return target
      })
      return ok(toDocument(updated))
    }),
  ),
]
