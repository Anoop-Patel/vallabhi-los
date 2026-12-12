import { useRef, useState, type ReactNode } from 'react'
import { useForm, useWatch, type FieldPath } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useQueryClient } from '@tanstack/react-query'
import { useNavigate } from 'react-router'
import type { z } from 'zod'
import { ArrowLeft, ArrowRight, Check, CheckCircle2, FileText, FolderClock, Loader2, Upload, X } from 'lucide-react'
import { toast } from 'sonner'
import { Button, ButtonLink } from '@/components/ui/button'
import { Card, CardBody, DescriptionList } from '@/components/ui/card'
import { Alert, EmptyState } from '@/components/ui/feedback'
import { Checkbox, Field, Input, InputGroup, Select } from '@/components/ui/form'
import { PageHeader } from '@/components/ui/page-header'
import { FullPageSpinner } from '@/components/ui/spinner'
import { DOCUMENT_TYPE_META, EMPLOYMENT_LABEL, PURPOSE_LABEL } from '@/constants/display'
import { useCurrentUser } from '@/features/auth/use-auth'
import { toApiError } from '@/lib/api-error'
import { ACCEPTED_FILE_TYPES, validateFile } from '@/lib/files'
import { cn } from '@/lib/cn'
import { calculateEmi, formatDate, formatFileSize, formatINR } from '@/lib/format'
import { createApplicationSchema, LIMITS } from '@/schemas'
import { EMPLOYMENT_TYPES, LOAN_PURPOSES, MANDATORY_DOCUMENT_TYPES, type DocumentType } from '@/types/enums'
import { applicationsApi } from '../api'
import { StatusBadge } from '../components/status-badge'
import { applicationKeys, useApplications, useCreateApplication } from '../queries'

type FormInput = z.input<typeof createApplicationSchema>
type FormOutput = z.output<typeof createApplicationSchema>

const STEPS: Array<{ title: string; description: string; fields: FieldPath<FormInput>[] }> = [
  {
    title: 'Personal details',
    description: 'As they appear on your PAN card',
    fields: ['applicant.fullName', 'applicant.dateOfBirth', 'applicant.pan', 'applicant.phone', 'applicant.email'],
  },
  {
    title: 'Address & income',
    description: 'Where you live and how you earn',
    fields: [
      'applicant.address.line1',
      'applicant.address.line2',
      'applicant.address.city',
      'applicant.address.state',
      'applicant.address.pincode',
      'applicant.employmentType',
      'applicant.employerName',
      'applicant.monthlyIncome',
    ],
  },
  { title: 'Loan details', description: 'How much you need and for how long', fields: ['loan.amount', 'loan.tenureMonths', 'loan.purpose'] },
  { title: 'Documents', description: 'PDF, JPG or PNG up to 5 MB', fields: [] },
  { title: 'Review & submit', description: 'Check everything before submitting', fields: [] },
]

const TENURES = [6, 12, 18, 24, 36, 48, 60, 72, 84]
const INDICATIVE_RATE = 12
const UPLOAD_TYPES: DocumentType[] = [...MANDATORY_DOCUMENT_TYPES, 'PHOTO']
const OPEN_STATUSES = ['SUBMITTED', 'UNDER_OPS_REVIEW', 'PENDING_DOCUMENTS', 'UNDER_CREDIT_REVIEW', 'APPROVED'] as const

type UploadState = 'pending' | 'uploading' | 'done' | 'failed'

export function NewApplicationPage() {
  // UX pre-check only; the API enforces the one-open-application rule (409 ACTIVE_APPLICATION_EXISTS).
  const openApps = useApplications({ status: [...OPEN_STATUSES], pageSize: 1 })

  if (openApps.isPending) return <FullPageSpinner />
  const existing = openApps.data?.data[0]
  if (existing) {
    return (
      <EmptyState
        icon={FolderClock}
        title="You already have an application in progress"
        description={
          <span className="flex flex-col items-center gap-2">
            <span>
              <span className="font-mono font-medium text-slate-700">{existing.applicationNo}</span> for {formatINR(existing.loanAmount)}
            </span>
            <StatusBadge status={existing.status} />
            <span>You can apply again once it is closed.</span>
          </span>
        }
        action={<ButtonLink to={`/applications/${existing.id}`}>View application</ButtonLink>}
        className="py-20"
      />
    )
  }
  return <ApplicationWizard />
}

function ApplicationWizard() {
  const user = useCurrentUser()
  const navigate = useNavigate()
  const [step, setStep] = useState(0)
  const [files, setFiles] = useState<Partial<Record<DocumentType, File>>>({})
  const [filesError, setFilesError] = useState<string | null>(null)
  const [consent, setConsent] = useState(false)
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [uploads, setUploads] = useState<Partial<Record<DocumentType, UploadState>>>({})
  const [phase, setPhase] = useState<'editing' | 'creating' | 'uploading'>('editing')
  const headingRef = useRef<HTMLHeadingElement>(null)

  const form = useForm<FormInput, unknown, FormOutput>({
    resolver: zodResolver(createApplicationSchema),
    mode: 'onTouched',
    defaultValues: {
      applicant: {
        fullName: user.name,
        dateOfBirth: '',
        pan: '',
        phone: user.phone,
        email: user.email,
        address: { line1: '', line2: '', city: '', state: '', pincode: '' },
        employmentType: 'SALARIED',
        employerName: '',
        monthlyIncome: undefined as unknown as number,
      },
      loan: { amount: 300000, tenureMonths: 36, purpose: 'PERSONAL' },
    },
  })
  const { errors } = form.formState
  const create = useCreateApplication()
  const queryClient = useQueryClient()
  const busy = phase !== 'editing'

  const goTo = (next: number) => {
    setStep(next)
    requestAnimationFrame(() => headingRef.current?.focus())
  }

  const next = async () => {
    const fields = STEPS[step]!.fields
    if (fields.length && !(await form.trigger(fields, { shouldFocus: true }))) return
    if (step === 3) {
      const missing = MANDATORY_DOCUMENT_TYPES.filter((t) => !files[t])
      if (missing.length) {
        setFilesError(`Please add: ${missing.map((t) => DOCUMENT_TYPE_META[t].label).join(', ')}`)
        return
      }
    }
    goTo(step + 1)
  }

  const submit = form.handleSubmit(async (values) => {
    setSubmitError(null)
    setPhase('creating')
    let applicationId: string
    try {
      applicationId = (await create.mutateAsync(values)).id
    } catch (error) {
      const apiError = toApiError(error)
      setPhase('editing')
      if (apiError.code === 'VALIDATION_ERROR') {
        for (const d of apiError.details) form.setError(d.field as FieldPath<FormInput>, { message: d.message })
        setSubmitError('Some details need fixing. Go back to the highlighted step.')
      } else {
        setSubmitError(apiError.message)
      }
      return
    }

    // Upload documents one by one so progress is visible and one failure doesn't block the rest.
    setPhase('uploading')
    const entries = Object.entries(files) as Array<[DocumentType, File]>
    setUploads(Object.fromEntries(entries.map(([t]) => [t, 'pending'])))
    let failures = 0
    for (const [docType, file] of entries) {
      setUploads((u) => ({ ...u, [docType]: 'uploading' }))
      try {
        await applicationsApi.uploadDocument(applicationId, docType, file)
        setUploads((u) => ({ ...u, [docType]: 'done' }))
      } catch {
        failures++
        setUploads((u) => ({ ...u, [docType]: 'failed' }))
      }
    }

    // The detail cached at creation has no documents yet: refetch it before showing it.
    await queryClient.invalidateQueries({ queryKey: applicationKeys.detail(applicationId) })

    if (failures) toast.warning('Application submitted, but some documents failed to upload. You can upload them from the application page.')
    else toast.success('Application submitted successfully')
    navigate(`/applications/${applicationId}`, { replace: true })
  })

  const values = useWatch({ control: form.control }) as FormInput
  const emi = calculateEmi(Number(values.loan?.amount) || 0, INDICATIVE_RATE, Number(values.loan?.tenureMonths) || 0)

  return (
    <div className="mx-auto max-w-3xl animate-fade-in">
      <PageHeader title="Apply for a loan" description="It takes about 5 minutes. Your progress stays on this page until you submit." />

      <WizardProgress step={step} />

      <Card className="mt-6">
        <CardBody className="p-5 sm:p-8">
          <div className="mb-6">
            <h2 ref={headingRef} tabIndex={-1} className="text-lg font-semibold text-slate-900 outline-none">
              {STEPS[step]!.title}
            </h2>
            <p className="mt-0.5 text-sm text-slate-500">{STEPS[step]!.description}</p>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault()
              if (step < STEPS.length - 1) void next()
            }}
            noValidate
          >
            {step === 0 && (
              <div className="grid gap-5 sm:grid-cols-2">
                <Field label="Full name" required error={errors.applicant?.fullName?.message} className="sm:col-span-2">
                  {(a) => <Input {...a} autoComplete="name" {...form.register('applicant.fullName')} />}
                </Field>
                <Field label="Date of birth" required error={errors.applicant?.dateOfBirth?.message} hint={`Age ${LIMITS.age.min}–${LIMITS.age.max}`}>
                  {(a) => <Input {...a} type="date" autoComplete="bday" max={new Date().toISOString().slice(0, 10)} {...form.register('applicant.dateOfBirth')} />}
                </Field>
                <Field label="PAN" required error={errors.applicant?.pan?.message} hint="10 characters, e.g. ABCDE1234F">
                  {(a) => (
                    <Input
                      {...a}
                      className="font-mono uppercase"
                      maxLength={10}
                      autoComplete="off"
                      {...form.register('applicant.pan', { setValueAs: (v: string) => v.toUpperCase() })}
                    />
                  )}
                </Field>
                <Field label="Mobile number" required error={errors.applicant?.phone?.message}>
                  {(a) => <Input {...a} type="tel" inputMode="numeric" maxLength={10} {...form.register('applicant.phone')} />}
                </Field>
                <Field label="Email" required error={errors.applicant?.email?.message}>
                  {(a) => <Input {...a} type="email" {...form.register('applicant.email')} />}
                </Field>
              </div>
            )}

            {step === 1 && (
              <div className="grid gap-5 sm:grid-cols-2">
                <Field label="Address line 1" required error={errors.applicant?.address?.line1?.message} className="sm:col-span-2">
                  {(a) => <Input {...a} autoComplete="address-line1" placeholder="House no., street" {...form.register('applicant.address.line1')} />}
                </Field>
                <Field label="Address line 2" error={errors.applicant?.address?.line2?.message} className="sm:col-span-2">
                  {(a) => <Input {...a} autoComplete="address-line2" placeholder="Landmark (optional)" {...form.register('applicant.address.line2')} />}
                </Field>
                <Field label="City" required error={errors.applicant?.address?.city?.message}>
                  {(a) => <Input {...a} autoComplete="address-level2" {...form.register('applicant.address.city')} />}
                </Field>
                <Field label="State" required error={errors.applicant?.address?.state?.message}>
                  {(a) => <Input {...a} autoComplete="address-level1" {...form.register('applicant.address.state')} />}
                </Field>
                <Field label="PIN code" required error={errors.applicant?.address?.pincode?.message}>
                  {(a) => <Input {...a} inputMode="numeric" maxLength={6} autoComplete="postal-code" {...form.register('applicant.address.pincode')} />}
                </Field>
                <div className="hidden sm:block" />

                <fieldset className="sm:col-span-2">
                  <legend className="text-sm font-medium text-slate-700">
                    Employment type <span className="text-rose-600">*</span>
                  </legend>
                  <div className="mt-2 grid grid-cols-2 gap-3">
                    {EMPLOYMENT_TYPES.map((type) => (
                      <label
                        key={type}
                        className="flex cursor-pointer items-center gap-2.5 rounded-lg border border-slate-200 px-4 py-3 text-sm font-medium hover:bg-slate-50 has-checked:border-brand-500 has-checked:bg-brand-50 has-checked:text-brand-900"
                      >
                        <input type="radio" value={type} className="accent-brand-700" {...form.register('applicant.employmentType')} />
                        {EMPLOYMENT_LABEL[type]}
                      </label>
                    ))}
                  </div>
                </fieldset>
                {values.applicant?.employmentType === 'SALARIED' && (
                  <Field label="Employer name" required error={errors.applicant?.employerName?.message}>
                    {(a) => <Input {...a} autoComplete="organization" {...form.register('applicant.employerName')} />}
                  </Field>
                )}
                <Field
                  label={values.applicant?.employmentType === 'SALARIED' ? 'Net monthly salary' : 'Average monthly income'}
                  required
                  error={errors.applicant?.monthlyIncome?.message}
                >
                  {(a) => (
                    <InputGroup prefix="₹">
                      <Input {...a} type="number" inputMode="numeric" min={0} step={1000} {...form.register('applicant.monthlyIncome', { valueAsNumber: true })} />
                    </InputGroup>
                  )}
                </Field>
              </div>
            )}

            {step === 2 && (
              <div className="space-y-6">
                <Field
                  label="Loan amount"
                  required
                  error={errors.loan?.amount?.message}
                  hint={`${formatINR(LIMITS.loanAmount.min)} to ${formatINR(LIMITS.loanAmount.max)}`}
                >
                  {(a) => (
                    <div className="space-y-3">
                      <InputGroup prefix="₹">
                        <Input {...a} type="number" inputMode="numeric" step={10000} {...form.register('loan.amount', { valueAsNumber: true })} />
                      </InputGroup>
                      <input
                        type="range"
                        min={LIMITS.loanAmount.min}
                        max={LIMITS.loanAmount.max}
                        step={10000}
                        value={Number(values.loan?.amount) || LIMITS.loanAmount.min}
                        onChange={(e) => form.setValue('loan.amount', Number(e.target.value), { shouldValidate: true })}
                        className="w-full accent-brand-700"
                        aria-label="Loan amount slider"
                      />
                    </div>
                  )}
                </Field>
                <div className="grid gap-5 sm:grid-cols-2">
                  <Field label="Tenure" required error={errors.loan?.tenureMonths?.message}>
                    {(a) => (
                      <Select {...a} {...form.register('loan.tenureMonths', { valueAsNumber: true })}>
                        {TENURES.map((t) => (
                          <option key={t} value={t}>
                            {t} months{t % 12 === 0 ? ` (${t / 12} yr${t > 12 ? 's' : ''})` : ''}
                          </option>
                        ))}
                      </Select>
                    )}
                  </Field>
                  <Field label="Purpose" required error={errors.loan?.purpose?.message}>
                    {(a) => (
                      <Select {...a} {...form.register('loan.purpose')}>
                        {LOAN_PURPOSES.map((p) => (
                          <option key={p} value={p}>
                            {PURPOSE_LABEL[p]}
                          </option>
                        ))}
                      </Select>
                    )}
                  </Field>
                </div>
                <div className="rounded-xl border border-brand-100 bg-brand-50/60 p-5">
                  <p className="text-sm text-brand-900">Estimated monthly EMI</p>
                  <p className="tabular mt-1 text-3xl font-semibold text-brand-950">{emi ? formatINR(emi) : '—'}</p>
                  <p className="mt-1 text-xs text-brand-800/80">
                    Indicative, at {INDICATIVE_RATE}% p.a. Your final rate is set by our credit team.
                  </p>
                </div>
              </div>
            )}

            {step === 3 && (
              <div className="space-y-3">
                {filesError && <Alert tone="danger">{filesError}</Alert>}
                {UPLOAD_TYPES.map((type) => (
                  <FilePicker
                    key={type}
                    type={type}
                    file={files[type]}
                    onChange={(file) => {
                      setFilesError(null)
                      setFiles((f) => ({ ...f, [type]: file }))
                    }}
                  />
                ))}
              </div>
            )}

            {step === 4 && (
              <ReviewStep values={values} files={files} emi={emi} uploads={uploads} phase={phase} onEdit={goTo} />
            )}

            {submitError && (
              <Alert tone="danger" className="mt-6">
                {submitError}
              </Alert>
            )}

            <div className="mt-8 flex items-center justify-between gap-3 border-t border-slate-100 pt-6">
              {step > 0 ? (
                <Button variant="secondary" onClick={() => goTo(step - 1)} disabled={busy} leftIcon={<ArrowLeft className="size-4" />}>
                  Back
                </Button>
              ) : (
                <span />
              )}
              {step < STEPS.length - 1 ? (
                <Button type="submit">
                  Continue
                  <ArrowRight className="size-4" />
                </Button>
              ) : (
                <div className="flex flex-col items-end gap-3">
                  <label className="flex max-w-md cursor-pointer items-start gap-2 text-sm text-slate-600">
                    <Checkbox className="mt-0.5" checked={consent} onChange={(e) => setConsent(e.target.checked)} disabled={busy} />
                    I confirm the details are correct and authorise Vallabhi Capital to verify them and check my credit report.
                  </label>
                  <Button onClick={() => void submit()} disabled={!consent} loading={busy} size="lg">
                    {phase === 'uploading' ? 'Uploading documents…' : 'Submit application'}
                  </Button>
                </div>
              )}
            </div>
          </form>
        </CardBody>
      </Card>
    </div>
  )
}

function WizardProgress({ step }: { step: number }) {
  return (
    <nav aria-label="Application steps">
      <ol className="flex items-center gap-2">
        {STEPS.map((s, i) => (
          <li key={s.title} className="flex flex-1 flex-col gap-2">
            <span className={cn('h-1.5 rounded-full transition-colors', i <= step ? 'bg-brand-700' : 'bg-slate-200')} aria-hidden="true" />
            <span className={cn('hidden text-xs font-medium sm:block', i === step ? 'text-brand-800' : i < step ? 'text-slate-700' : 'text-slate-400')}>
              {i + 1}. {s.title}
            </span>
            <span className="sr-only">
              Step {i + 1} of {STEPS.length}: {s.title}
              {i < step ? ' (completed)' : i === step ? ' (current)' : ''}
            </span>
          </li>
        ))}
      </ol>
      <p className="mt-2 text-xs text-slate-500 sm:hidden">
        Step {step + 1} of {STEPS.length}: {STEPS[step]!.title}
      </p>
    </nav>
  )
}

function FilePicker({ type, file, onChange }: { type: DocumentType; file: File | undefined; onChange: (file: File | undefined) => void }) {
  const meta = DOCUMENT_TYPE_META[type]
  const inputRef = useRef<HTMLInputElement>(null)
  const [error, setError] = useState<string | null>(null)
  const [dragging, setDragging] = useState(false)

  const accept = (candidate: File | undefined) => {
    if (!candidate) return
    const problem = validateFile(candidate)
    setError(problem)
    if (!problem) onChange(candidate)
  }

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault()
        setDragging(true)
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={(e) => {
        e.preventDefault()
        setDragging(false)
        accept(e.dataTransfer.files[0])
      }}
      className={cn(
        'flex flex-col gap-3 rounded-xl border-2 border-dashed px-4 py-3.5 transition-colors sm:flex-row sm:items-center sm:justify-between',
        dragging ? 'border-brand-400 bg-brand-50' : file ? 'border-emerald-200 bg-emerald-50/40' : 'border-slate-200',
      )}
    >
      <div className="flex min-w-0 items-center gap-3">
        <div className={cn('flex size-9 shrink-0 items-center justify-center rounded-lg', file ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100 text-slate-500')}>
          {file ? <Check className="size-4" /> : <FileText className="size-4" />}
        </div>
        <div className="min-w-0">
          <p className="text-sm font-medium text-slate-900">
            {meta.label} {meta.mandatory ? <span className="text-rose-600">*</span> : <span className="text-xs font-normal text-slate-400">(optional)</span>}
          </p>
          <p className={cn('truncate text-xs', error ? 'text-rose-600' : 'text-slate-500')}>
            {error ?? (file ? `${file.name} · ${formatFileSize(file.size)}` : `${meta.hint} · drag a file here or browse`)}
          </p>
        </div>
      </div>
      <div className="flex shrink-0 gap-2">
        {file && (
          <Button variant="ghost" size="sm" onClick={() => onChange(undefined)} aria-label={`Remove ${meta.label}`}>
            <X className="size-4" />
          </Button>
        )}
        <input
          ref={inputRef}
          type="file"
          accept={ACCEPTED_FILE_TYPES}
          className="sr-only"
          tabIndex={-1}
          aria-hidden="true"
          onChange={(e) => {
            accept(e.target.files?.[0])
            e.target.value = ''
          }}
        />
        <Button variant="secondary" size="sm" onClick={() => inputRef.current?.click()} leftIcon={<Upload className="size-4" />}>
          {file ? 'Change' : 'Browse'}
        </Button>
      </div>
    </div>
  )
}

function ReviewStep({
  values,
  files,
  emi,
  uploads,
  phase,
  onEdit,
}: {
  values: FormInput
  files: Partial<Record<DocumentType, File>>
  emi: number
  uploads: Partial<Record<DocumentType, UploadState>>
  phase: 'editing' | 'creating' | 'uploading'
  onEdit: (step: number) => void
}) {
  const { applicant, loan } = values
  const section = (title: string, stepIndex: number, items: Array<{ label: string; value: ReactNode; wide?: boolean }>) => (
    <section className="rounded-xl border border-slate-200 p-4">
      <div className="mb-3 flex items-center justify-between">
        <h3 className="text-sm font-semibold text-slate-900">{title}</h3>
        {phase === 'editing' && (
          <button type="button" onClick={() => onEdit(stepIndex)} className="text-sm font-medium text-brand-700 hover:underline">
            Edit
          </button>
        )}
      </div>
      <DescriptionList items={items} />
    </section>
  )

  return (
    <div className="space-y-4">
      {section('Loan', 2, [
        { label: 'Amount', value: <span className="tabular">{formatINR(Number(loan.amount))}</span> },
        { label: 'Tenure', value: `${loan.tenureMonths} months` },
        { label: 'Purpose', value: PURPOSE_LABEL[loan.purpose] },
        { label: 'Indicative EMI', value: <span className="tabular">{formatINR(emi)}</span> },
      ])}
      {section('Personal', 0, [
        { label: 'Name', value: applicant.fullName },
        { label: 'Date of birth', value: formatDate(applicant.dateOfBirth) },
        { label: 'PAN', value: <span className="font-mono">{applicant.pan}</span> },
        { label: 'Mobile', value: applicant.phone },
        { label: 'Email', value: applicant.email, wide: true },
      ])}
      {section('Address & income', 1, [
        {
          label: 'Address',
          value: [applicant.address.line1, applicant.address.line2, applicant.address.city, applicant.address.state, applicant.address.pincode]
            .filter(Boolean)
            .join(', '),
          wide: true,
        },
        { label: 'Employment', value: EMPLOYMENT_LABEL[applicant.employmentType] },
        { label: 'Employer', value: applicant.employerName || '—' },
        { label: 'Monthly income', value: <span className="tabular">{formatINR(Number(applicant.monthlyIncome))}</span> },
      ])}
      <section className="rounded-xl border border-slate-200 p-4">
        <div className="mb-3 flex items-center justify-between">
          <h3 className="text-sm font-semibold text-slate-900">Documents</h3>
          {phase === 'editing' && (
            <button type="button" onClick={() => onEdit(3)} className="text-sm font-medium text-brand-700 hover:underline">
              Edit
            </button>
          )}
        </div>
        <ul className="space-y-2">
          {(Object.entries(files) as Array<[DocumentType, File]>).map(([type, file]) => {
            const state = uploads[type]
            return (
              <li key={type} className="flex items-center justify-between gap-3 text-sm">
                <span className="min-w-0 truncate">
                  <span className="font-medium text-slate-800">{DOCUMENT_TYPE_META[type].label}</span>
                  <span className="text-slate-500"> · {file.name}</span>
                </span>
                {state === 'uploading' && <Loader2 className="size-4 animate-spin text-brand-600" aria-label="Uploading" />}
                {state === 'done' && <CheckCircle2 className="size-4 text-emerald-600" aria-label="Uploaded" />}
                {state === 'failed' && <span className="text-xs font-medium text-rose-600">Failed</span>}
              </li>
            )
          })}
        </ul>
      </section>
    </div>
  )
}

