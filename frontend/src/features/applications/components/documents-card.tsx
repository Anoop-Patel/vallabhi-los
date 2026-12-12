import { useEffect, useMemo, useRef, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { BadgeCheck, Ban, Eye, FileText, FolderOpen, History, Upload } from 'lucide-react'
import { toast } from 'sonner'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { IconTile } from '@/components/ui/icon-tile'
import { Card, CardBody, CardHeader } from '@/components/ui/card'
import { Dialog } from '@/components/ui/dialog'
import { Alert } from '@/components/ui/feedback'
import { Field, Textarea } from '@/components/ui/form'
import { Spinner } from '@/components/ui/spinner'
import { DOCUMENT_STATUS_META, DOCUMENT_TYPE_META } from '@/constants/display'
import { getErrorMessage } from '@/lib/api-error'
import { cn } from '@/lib/cn'
import { formatDateTime, formatFileSize, formatRelative } from '@/lib/format'
import { ACCEPTED_FILE_TYPES, validateFile } from '@/lib/files'
import { DOCUMENT_TYPES, type DocumentType } from '@/types/enums'
import type { ApplicationDetail, LoanDocument } from '@/types/models'
import { applicationsApi } from '../api'
import { useReviewDocument, useUploadDocument } from '../queries'

interface Row {
  type: DocumentType
  latest: LoanDocument | null
  previous: LoanDocument[]
  requested: boolean
}

function buildRows(application: ApplicationDetail): Row[] {
  return DOCUMENT_TYPES.map((type) => {
    const docs = application.documents
      .filter((d) => d.docType === type)
      .sort((a, b) => b.uploadedAt.localeCompare(a.uploadedAt))
    return {
      type,
      latest: docs[0] ?? null,
      previous: docs.slice(1),
      requested: application.requestedDocuments.includes(type),
    }
  }).filter((row) => DOCUMENT_TYPE_META[row.type].mandatory || row.latest || row.requested)
}

export function DocumentsCard({ application }: { application: ApplicationDetail }) {
  const rows = buildRows(application)
  const { canUploadDocuments, canReviewDocuments } = application.permissions
  const [preview, setPreview] = useState<LoanDocument | null>(null)
  const [rejecting, setRejecting] = useState<LoanDocument | null>(null)
  const optionalTypes = (['PHOTO', 'OTHER'] as const).filter((t) => !rows.some((r) => r.type === t))

  const mandatory = rows.filter((r) => DOCUMENT_TYPE_META[r.type].mandatory)
  const verifiedCount = mandatory.filter((r) => r.latest?.status === 'VERIFIED').length

  return (
    <Card>
      <CardHeader
        title="Uploaded documents"
        eyebrow="Documents"
        icon={<IconTile icon={FolderOpen} tone="amber" />}
        description={`${verifiedCount} of ${mandatory.length} mandatory documents verified`}
      />
      {canReviewDocuments && (
        <div className="border-b border-slate-100 px-5 py-3">
          <Alert tone="info">Verify or reject each document. All mandatory documents must be verified before forwarding to credit.</Alert>
        </div>
      )}
      <ul className="divide-y divide-slate-100">
        {rows.map((row) => (
          <DocumentRow
            key={row.type}
            row={row}
            applicationId={application.id}
            canUpload={canUploadDocuments}
            canReview={canReviewDocuments}
            onPreview={setPreview}
            onReject={setRejecting}
          />
        ))}
      </ul>
      {canUploadDocuments && optionalTypes.length > 0 && (
        <CardBody className="flex flex-wrap items-center gap-2 border-t border-slate-100 bg-slate-50/50">
          <span className="text-xs text-slate-500">Optional:</span>
          {optionalTypes.map((type) => (
            <UploadButton key={type} applicationId={application.id} docType={type} label={`Add ${DOCUMENT_TYPE_META[type].label}`} />
          ))}
        </CardBody>
      )}

      <DocumentPreviewDialog applicationId={application.id} document={preview} onClose={() => setPreview(null)} />
      {rejecting && (
        <RejectDocumentDialog key={rejecting.id} applicationId={application.id} document={rejecting} onClose={() => setRejecting(null)} />
      )}
    </Card>
  )
}

function DocumentRow({
  row,
  applicationId,
  canUpload,
  canReview,
  onPreview,
  onReject,
}: {
  row: Row
  applicationId: string
  canUpload: boolean
  canReview: boolean
  onPreview: (doc: LoanDocument) => void
  onReject: (doc: LoanDocument) => void
}) {
  const meta = DOCUMENT_TYPE_META[row.type]
  const review = useReviewDocument(applicationId)
  const [showHistory, setShowHistory] = useState(false)
  const latest = row.latest
  const statusMeta = latest ? DOCUMENT_STATUS_META[latest.status] : null

  return (
    <li className={cn('px-5 py-4', row.requested && 'bg-amber-50/60')}>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex min-w-0 gap-3">
          <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-500">
            <FileText className="size-4" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <p className="flex flex-wrap items-center gap-2 text-sm font-medium text-slate-900">
              {meta.label}
              {meta.mandatory && <span className="text-[11px] font-normal text-slate-400">Required</span>}
              {row.requested && <Badge tone="warning" size="sm">Requested by operations</Badge>}
            </p>
            {latest ? (
              <p className="mt-0.5 truncate text-xs text-slate-500" title={latest.fileName}>
                {latest.fileName} · {formatFileSize(latest.sizeBytes)} ·{' '}
                <time dateTime={latest.uploadedAt} title={formatDateTime(latest.uploadedAt)}>
                  uploaded {formatRelative(latest.uploadedAt)}
                </time>
              </p>
            ) : (
              <p className="mt-0.5 text-xs text-slate-500">{meta.hint}</p>
            )}
            {latest?.status === 'REJECTED' && latest.remarks && (
              <p className="mt-1.5 text-xs text-rose-700">
                <span className="font-medium">Rejected:</span> {latest.remarks}
              </p>
            )}
            {latest?.status === 'VERIFIED' && latest.verifiedBy && (
              <p className="mt-1 text-xs text-slate-500">Verified by {latest.verifiedBy.name}</p>
            )}
          </div>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2 sm:justify-end">
          {statusMeta ? (
            <Badge tone={statusMeta.tone} icon={statusMeta.icon} size="sm">
              {statusMeta.label}
            </Badge>
          ) : (
            <Badge tone="neutral" size="sm">Not uploaded</Badge>
          )}
          {latest && (
            <Button variant="ghost" size="sm" onClick={() => onPreview(latest)} leftIcon={<Eye className="size-4" />}>
              View
            </Button>
          )}
          {canReview && latest && latest.status !== 'VERIFIED' && (
            <Button
              variant="secondary"
              size="sm"
              loading={review.isPending}
              leftIcon={<BadgeCheck className="size-4 text-emerald-600" />}
              onClick={() =>
                review.mutate(
                  { docId: latest.id, body: { status: 'VERIFIED' } },
                  {
                    onSuccess: () => toast.success(`${meta.label} verified`),
                    onError: (e) => toast.error(getErrorMessage(e)),
                  },
                )
              }
            >
              Verify
            </Button>
          )}
          {canReview && latest && latest.status !== 'REJECTED' && (
            <Button variant="secondary" size="sm" leftIcon={<Ban className="size-4 text-rose-600" />} onClick={() => onReject(latest)}>
              Reject
            </Button>
          )}
          {canUpload && latest?.status !== 'VERIFIED' && (
            <UploadButton applicationId={applicationId} docType={row.type} label={latest ? 'Replace' : 'Upload'} primary={row.requested || !latest} />
          )}
        </div>
      </div>

      {row.previous.length > 0 && (
        <div className="mt-2 pl-12">
          <button
            type="button"
            onClick={() => setShowHistory((v) => !v)}
            className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-slate-700"
            aria-expanded={showHistory}
          >
            <History className="size-3.5" aria-hidden="true" />
            {showHistory ? 'Hide' : 'Show'} {row.previous.length} earlier upload{row.previous.length > 1 ? 's' : ''}
          </button>
          {showHistory && (
            <ul className="mt-2 space-y-1.5">
              {row.previous.map((doc) => (
                <li key={doc.id} className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                  <button type="button" onClick={() => onPreview(doc)} className="font-medium text-slate-700 hover:underline">
                    {doc.fileName}
                  </button>
                  · {formatDateTime(doc.uploadedAt)} · {DOCUMENT_STATUS_META[doc.status].label}
                  {doc.remarks && <span className="text-rose-700">({doc.remarks})</span>}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </li>
  )
}

function UploadButton({ applicationId, docType, label, primary = false }: { applicationId: string; docType: DocumentType; label: string; primary?: boolean }) {
  const inputRef = useRef<HTMLInputElement>(null)
  const upload = useUploadDocument(applicationId)
  const [progress, setProgress] = useState<number | null>(null)

  const onFile = (file: File | undefined) => {
    if (!file) return
    const problem = validateFile(file)
    if (problem) {
      toast.error(problem)
      return
    }
    setProgress(0)
    upload.mutate(
      { docType, file, onProgress: setProgress },
      {
        onSuccess: () => toast.success(`${DOCUMENT_TYPE_META[docType].label} uploaded`),
        onError: (e) => toast.error(getErrorMessage(e)),
        onSettled: () => setProgress(null),
      },
    )
  }

  return (
    <>
      <input
        ref={inputRef}
        type="file"
        accept={ACCEPTED_FILE_TYPES}
        className="sr-only"
        tabIndex={-1}
        aria-hidden="true"
        onChange={(e) => {
          onFile(e.target.files?.[0])
          e.target.value = ''
        }}
      />
      <Button
        variant={primary ? 'primary' : 'secondary'}
        size="sm"
        loading={upload.isPending}
        leftIcon={<Upload className="size-4" />}
        onClick={() => inputRef.current?.click()}
      >
        {upload.isPending && progress !== null ? `${progress}%` : label}
      </Button>
    </>
  )
}

function DocumentPreviewDialog({ applicationId, document, onClose }: { applicationId: string; document: LoanDocument | null; onClose: () => void }) {
  const file = useQuery({
    queryKey: ['document-file', applicationId, document?.id],
    queryFn: () => applicationsApi.downloadDocument(applicationId, document!.id),
    enabled: Boolean(document),
    staleTime: 5 * 60_000,
  })
  const blob = document ? file.data : undefined
  const url = useMemo(() => (blob ? URL.createObjectURL(blob) : null), [blob])
  useEffect(() => () => {
    if (url) URL.revokeObjectURL(url)
  }, [url])
  const mime = blob?.type ?? ''
  const error = file.isError ? getErrorMessage(file.error) : null

  return (
    <Dialog
      open={Boolean(document)}
      onClose={onClose}
      size="lg"
      title={document ? DOCUMENT_TYPE_META[document.docType].label : ''}
      description={document?.fileName}
      footer={
        url && document ? (
          <a href={url} download={document.fileName} className="text-sm font-medium text-brand-700 hover:underline">
            Download file
          </a>
        ) : undefined
      }
    >
      <div className="flex h-[60vh] items-center justify-center overflow-hidden rounded-lg bg-slate-100">
        {error ? (
          <p className="text-sm text-rose-700">{error}</p>
        ) : !url ? (
          <Spinner label="Loading document" />
        ) : mime.startsWith('image/') ? (
          <img src={url} alt={document?.fileName ?? ''} className="max-h-full max-w-full object-contain" />
        ) : (
          <iframe src={url} title={document?.fileName ?? 'Document'} className="h-full w-full" />
        )}
      </div>
    </Dialog>
  )
}

function RejectDocumentDialog({ applicationId, document, onClose }: { applicationId: string; document: LoanDocument; onClose: () => void }) {
  const [remarks, setRemarks] = useState('')
  const [fieldError, setFieldError] = useState<string | null>(null)
  const review = useReviewDocument(applicationId)

  const submit = () => {
    if (remarks.trim().length < 5) {
      setFieldError('Give a reason (at least 5 characters)')
      return
    }
    review.mutate(
      { docId: document.id, body: { status: 'REJECTED', remarks: remarks.trim() } },
      {
        onSuccess: () => {
          toast.success(`${DOCUMENT_TYPE_META[document.docType].label} rejected`)
          onClose()
        },
      },
    )
  }

  return (
    <Dialog
      open
      onClose={onClose}
      dismissible={!review.isPending}
      size="sm"
      title={`Reject ${DOCUMENT_TYPE_META[document.docType].label}`}
      description="The customer will see this reason. Request documents afterwards to ask for a new upload."
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={review.isPending}>
            Cancel
          </Button>
          <Button variant="danger" onClick={submit} loading={review.isPending}>
            Reject document
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        {review.isError && <Alert tone="danger">{getErrorMessage(review.error)}</Alert>}
        <Field label="Reason" required error={fieldError ?? undefined}>
          {(a) => (
            <Textarea
              {...a}
              value={remarks}
              onChange={(e) => {
                setRemarks(e.target.value)
                setFieldError(null)
              }}
              placeholder="e.g. Image is blurred, name not readable"
              maxLength={300}
              autoFocus
            />
          )}
        </Field>
      </div>
    </Dialog>
  )
}
