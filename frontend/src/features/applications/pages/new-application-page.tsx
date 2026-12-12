import { useRef, useState, type ReactNode } from 'react'
import { Controller, useForm, useWatch, type FieldPath } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useQueryClient } from '@tanstack/react-query'
import { useNavigate } from 'react-router'
import type { z } from 'zod'
import { ArrowLeft, ArrowRight, BadgeIndianRupee, Check, CheckCircle2, FilePlus2, FileText, FolderClock, Loader2, ShieldCheck, Upload, X } from 'lucide-react'
import { toast } from 'sonner'
import { Button, ButtonLink } from '@/components/ui/button'
import { Card, CardBody, DescriptionList } from '@/components/ui/card'
import { Alert, EmptyState } from '@/components/ui/feedback'
import { Checkbox, Field, Input, InputGroup } from '@/components/ui/form'
import { SelectMenu } from '@/components/ui/select-menu'
import { IconTile } from '@/components/ui/icon-tile'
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
    <div className="animate-rise">
      <PageHeader icon={FilePlus2} title="Apply for a loan" description="It takes about 5 minutes. Your progress stays on this page until you submit." />

      <div className="grid gap-6 lg:grid-cols-[300px_minmax(0,1fr)] xl:grid-cols-[320px_minmax(0,1fr)_300px]">
        <aside className="lg:sticky lg:top-24 lg:self-start">
          <WizardProgress step={step} onSelect={(i) => !busy && i < step && goTo(i)} />
        </aside>

      <Card className="min-w-0">
        <CardBody className="p-5 sm:p-8">
          <div className="mb-6 flex items-center gap-4 border-b border-slate-100 pb-5">
            <span className="tabular flex size-11 shrink-0 items-center justify-center rounded-2xl bg-brand-700 text-base font-semibold text-white">{step + 1}</span>
            <div>
              <p className="text-[11px] font-semibold tracking-[0.08em] text-slate-400 uppercase">
                Step {step + 1} of {STEPS.length}
              </p>
              <h2 ref={headingRef} tabIndex={-1} className="text-lg font-semibold text-slate-900 outline-none">
                {STEPS[step]!.title}
              </h2>
              <p className="text-sm text-slate-500">{STEPS[step]!.description}</p>
            </div>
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
                        className="flex cursor-pointer items-center gap-3 rounded-2xl border border-slate-200 px-4 py-3.5 text-sm font-medium transition hover:border-slate-300 has-checked:border-brand-500 has-checked:bg-brand-50 has-checked:text-brand-900 has-checked:ring-2 has-checked:ring-brand-100"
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
                      <Controller
                        control={form.control}
                        name="loan.tenureMonths"
                        render={({ field }) => (
                          <SelectMenu
                            {...a}
                            name={field.name}
                            value={String(field.value)}
                            onChange={(v) => field.onChange(Number(v))}
                            onBlur={field.onBlur}
                            searchable={false}
                            options={TENURES.map((t) => ({
                              value: String(t),
                              label: `${t} months`,
                              description: t % 12 === 0 ? `${t / 12} year${t > 12 ? 's' : ''}` : undefined,
                            }))}
                          />
                        )}
                      />
                    )}
                  </Field>
                  <Field label="Purpose" required error={errors.loan?.purpose?.message}>
                    {(a) => (
                      <Controller
                        control={form.control}
                        name="loan.purpose"
                        render={({ field }) => (
                          <SelectMenu
                            {...a}
                            name={field.name}
                            value={field.value}
                            onChange={field.onChange}
                            onBlur={field.onBlur}
                            searchable={false}
                            options={LOAN_PURPOSES.map((p) => ({ value: p, label: PURPOSE_LABEL[p] }))}
                          />
                        )}
                      />
                    )}
                  </Field>
                </div>
                <div className="rounded-2xl border border-brand-100 bg-linear-to-br from-brand-50 to-white p-5 xl:hidden">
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

        <aside className="hidden space-y-4 xl:sticky xl:top-24 xl:block xl:self-start" aria-label="Summary">
          <div className="relative overflow-hidden rounded-2xl bg-brand-800 p-5 text-white shadow-card">
            <div className="pointer-events-none absolute -top-10 -right-10 size-40 rounded-full bg-brand-600/50 blur-2xl" aria-hidden="true" />
            <div className="relative">
              <p className="flex items-center gap-2 text-[11px] font-semibold tracking-[0.08em] text-brand-200 uppercase">
                <BadgeIndianRupee className="size-4" aria-hidden="true" /> Your request
              </p>
              <p className="tabular mt-3 text-3xl font-semibold tracking-tight">{formatINR(Number(values.loan?.amount) || 0)}</p>
              <p className="mt-1 text-sm text-brand-100">
                {values.loan?.tenureMonths} months · {values.loan?.purpose ? PURPOSE_LABEL[values.loan.purpose] : ''}
              </p>
              <div className="mt-4 rounded-xl bg-white/10 px-3.5 py-3">
                <p className="text-xs text-brand-100">Indicative EMI at {INDICATIVE_RATE}% p.a.</p>
                <p className="tabular text-xl font-semibold">{emi ? formatINR(emi) : '—'}</p>
              </div>
            </div>
          </div>
          <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-card">
            <IconTile icon={ShieldCheck} tone="brand" size="sm" />
            <p className="mt-3 text-sm font-semibold text-slate-900">Keep these ready</p>
            <ul className="mt-2 space-y-1.5 text-[13px] text-slate-600">
              {MANDATORY_DOCUMENT_TYPES.map((t) => (
                <li key={t} className="flex items-center gap-2">
                  <Check className={cn('size-3.5', files[t] ? 'text-brand-600' : 'text-slate-300')} aria-hidden="true" />
                  {DOCUMENT_TYPE_META[t].label}
                </li>
              ))}
            </ul>
          </div>
        </aside>
      </div>
    </div>
  )
}

function WizardProgress({ step, onSelect }: { step: number; onSelect: (step: number) => void }) {
  return (
    <nav aria-label="Application steps" className="rounded-2xl border border-slate-200/80 bg-white p-3 shadow-card sm:p-4">
      {/* Mobile: compact bar */}
      <div className="lg:hidden">
        <div className="flex gap-1.5" aria-hidden="true">
          {STEPS.map((s, i) => (
            <span key={s.title} className={cn('h-1.5 flex-1 rounded-full', i <= step ? 'bg-brand-600' : 'bg-slate-200')} />
          ))}
        </div>
        <p className="mt-2 text-xs font-medium text-slate-600">
          Step {step + 1} of {STEPS.length}: {STEPS[step]!.title}
        </p>
      </div>
      {/* Desktop: vertical stepper */}
      <ol className="hidden lg:block">
        {STEPS.map((s, i) => {
          const done = i < step
          const current = i === step
          return (
            <li key={s.title} className="relative">
              {i < STEPS.length - 1 && (
                <span className={cn('absolute top-12 bottom-0 left-[27px] w-0.5 rounded-full', done ? 'bg-brand-500' : 'bg-slate-200')} aria-hidden="true" />
              )}
              <button
                type="button"
                onClick={() => onSelect(i)}
                disabled={!done}
                aria-current={current ? 'step' : undefined}
                className={cn('flex w-full items-start gap-3 rounded-xl p-2.5 text-left transition-colors', current && 'bg-brand-50/70', done && 'hover:bg-slate-50')}
              >
                <span
                  className={cn(
                    'relative z-10 flex size-8 shrink-0 items-center justify-center rounded-full text-sm font-semibold ring-4 ring-white',
                    done ? 'bg-brand-600 text-white' : current ? 'bg-white text-brand-700 outline-2 outline-brand-500' : 'bg-slate-100 text-slate-400',
                  )}
                >
                  {done ? <Check className="size-4" strokeWidth={3} aria-hidden="true" /> : i + 1}
                </span>
                <span className="min-w-0 pt-0.5 pb-3">
                  <span className={cn('block text-sm font-semibold', current ? 'text-brand-800' : done ? 'text-slate-800' : 'text-slate-400')}>{s.title}</span>
                  <span className="block text-xs text-slate-500">{s.description}</span>
                  <span className="sr-only">{done ? ' (completed)' : current ? ' (current)' : ''}</span>
                </span>
              </button>
            </li>
          )
        })}
      </ol>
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
        'flex flex-col gap-3 rounded-2xl border-2 border-dashed px-4 py-4 transition-colors sm:flex-row sm:items-center sm:justify-between',
        dragging ? 'border-brand-400 bg-brand-50' : file ? 'border-brand-200 bg-brand-50/40' : 'border-slate-200 hover:border-slate-300',
      )}
    >
      <div className="flex min-w-0 items-center gap-3">
        <div className={cn('flex size-10 shrink-0 items-center justify-center rounded-xl', file ? 'bg-brand-600 text-white' : 'bg-slate-100 text-slate-500')}>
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
    <section className="rounded-2xl border border-slate-200 p-4 sm:p-5">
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
      <section className="rounded-2xl border border-slate-200 p-4 sm:p-5">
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

