import { useState } from 'react'
import { useForm, useWatch, type Resolver } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Dialog } from '@/components/ui/dialog'
import { Alert } from '@/components/ui/feedback'
import { Checkbox, Field, Input, InputGroup, Textarea } from '@/components/ui/form'
import { ACTION_META, DOCUMENT_TYPE_META, TIMELINE_ACTION_LABEL } from '@/constants/display'
import { ApiError, toApiError } from '@/lib/api-error'
import { calculateEmi, formatINR } from '@/lib/format'
import { actionSchemas, LIMITS } from '@/schemas'
import { DOCUMENT_TYPES, type DocumentType, type WorkflowAction } from '@/types/enums'
import type { ApplicationDetail } from '@/types/models'
import { useWorkflowAction } from '../queries'

interface ActionFormValues {
  version: number
  remarks?: string
  requestedDocuments?: DocumentType[]
  sanctionedAmount?: number
  interestRate?: number
}

/** What each action asks for and how the dialog explains it. */
const ACTION_COPY: Record<WorkflowAction, { title: string; description: string; confirm: string; remarks: 'required' | 'optional' | 'none'; remarksLabel?: string }> = {
  START_OPS_REVIEW: {
    title: 'Start operations review',
    description: 'The application will be assigned to you, and you will be able to verify documents.',
    confirm: 'Start review',
    remarks: 'none',
  },
  REQUEST_DOCUMENTS: {
    title: 'Request documents from customer',
    description: 'The application moves to "Pending Documents" until the customer uploads and resubmits.',
    confirm: 'Send request',
    remarks: 'required',
    remarksLabel: 'Message to customer',
  },
  RESUBMIT_DOCUMENTS: {
    title: 'Resubmit for review',
    description: 'Your application goes back to the operations team for verification.',
    confirm: 'Resubmit',
    remarks: 'optional',
    remarksLabel: 'Note for the reviewer',
  },
  FORWARD_TO_CREDIT: {
    title: 'Forward to credit',
    description: 'Confirms that KYC and documents are verified. A bureau check is run and a credit manager evaluates the application.',
    confirm: 'Forward to credit',
    remarks: 'optional',
    remarksLabel: 'Notes for credit',
  },
  APPROVE: {
    title: 'Approve application',
    description: 'Set the sanctioned terms. The decision is recorded and shown to the customer.',
    confirm: 'Approve',
    remarks: 'required',
    remarksLabel: 'Approval remarks',
  },
  REJECT: {
    title: 'Reject application',
    description: 'This is final. The customer can submit a new application later.',
    confirm: 'Reject application',
    remarks: 'required',
    remarksLabel: 'Reason for rejection',
  },
  MARK_READY_FOR_DISBURSEMENT: {
    title: 'Mark ready for disbursement',
    description: 'Hands the approved loan over to the disbursement team. No further changes are possible.',
    confirm: 'Confirm hand-over',
    remarks: 'optional',
    remarksLabel: 'Notes',
  },
}

/** Workflow buttons for the detail header. Only what the server says is allowed (availableActions). */
export function ActionPanel({ application }: { application: ApplicationDetail }) {
  const [active, setActive] = useState<WorkflowAction | null>(null)
  const actions = application.availableActions

  if (actions.length === 0) return null

  // Destructive/secondary first, primary last (rightmost), as in most enterprise toolbars.
  const order = (a: WorkflowAction) => (ACTION_META[a].variant === 'danger' ? 0 : ACTION_META[a].variant === 'secondary' ? 1 : 2)
  return (
    <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Available actions">
      {[...actions].sort((a, b) => order(a) - order(b)).map((action) => (
        <Button key={action} variant={ACTION_META[action].variant} onClick={() => setActive(action)}>
          {ACTION_META[action].label}
        </Button>
      ))}
      {active && <ActionDialog key={active} application={application} action={active} onClose={() => setActive(null)} />}
    </div>
  )
}

function ActionDialog({ application, action, onClose }: { application: ApplicationDetail; action: WorkflowAction; onClose: () => void }) {
  const copy = ACTION_COPY[action]
  const mutation = useWorkflowAction(application.id)
  const [serverError, setServerError] = useState<ApiError | null>(null)

  const rejectedTypes = application.documents.filter((d) => d.status === 'REJECTED').map((d) => d.docType)
  const form = useForm<ActionFormValues>({
    resolver: zodResolver(actionSchemas[action]) as unknown as Resolver<ActionFormValues>,
    defaultValues: {
      version: application.version,
      remarks: '',
      requestedDocuments: [...new Set(rejectedTypes)],
      sanctionedAmount: application.loan.amount,
      interestRate: 12.5,
    },
  })
  const { errors } = form.formState


  const onSubmit = form.handleSubmit((values) => {
    setServerError(null)
    const body = {
      version: values.version,
      ...(values.remarks?.trim() && { remarks: values.remarks.trim() }),
      ...(action === 'REQUEST_DOCUMENTS' && { requestedDocuments: values.requestedDocuments }),
      ...(action === 'APPROVE' && { sanctionedAmount: values.sanctionedAmount, interestRate: values.interestRate }),
    }
    mutation.mutate(
      { action, body },
      {
        onSuccess: () => {
          toast.success(TIMELINE_ACTION_LABEL[action], { description: `${application.applicationNo} has been updated.` })
          onClose()
        },
        onError: (error) => {
          const apiError = toApiError(error)
          if (apiError.code === 'VERSION_CONFLICT' || apiError.code === 'INVALID_TRANSITION') {
            toast.warning(apiError.message, { description: 'The latest version has been loaded.' })
            onClose()
            return
          }
          for (const d of apiError.details) {
            if (['remarks', 'requestedDocuments', 'sanctionedAmount', 'interestRate'].includes(d.field)) {
              form.setError(d.field as keyof ActionFormValues, { message: d.message })
            }
          }
          setServerError(apiError)
        },
      },
    )
  })

  const [sanctioned, rate] = useWatch({ control: form.control, name: ['sanctionedAmount', 'interestRate'] })
  const emi =
    action === 'APPROVE' && Number.isFinite(sanctioned) && Number.isFinite(rate)
      ? calculateEmi(sanctioned ?? 0, rate ?? 0, application.loan.tenureMonths)
      : 0

  return (
    <Dialog
      open
      onClose={onClose}
      dismissible={!mutation.isPending}
      title={copy.title}
      description={copy.description}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={mutation.isPending}>
            Cancel
          </Button>
          <Button variant={ACTION_META[action].variant === 'secondary' ? 'primary' : ACTION_META[action].variant} onClick={onSubmit} loading={mutation.isPending}>
            {copy.confirm}
          </Button>
        </>
      }
    >
      <form onSubmit={onSubmit} className="space-y-5" noValidate>
        {serverError && (
          <Alert tone="danger" title={serverError.message}>
            {serverError.details.length > 0 && (
              <ul className="list-disc pl-4">
                {serverError.details.map((d) => (
                  <li key={d.field + d.message}>{d.message}</li>
                ))}
              </ul>
            )}
          </Alert>
        )}

        {action === 'REQUEST_DOCUMENTS' && (
          <fieldset>
            <legend className="text-sm font-medium text-slate-700">
              Documents needed <span className="text-rose-600">*</span>
            </legend>
            <div className="mt-2 grid gap-2 sm:grid-cols-2">
              {DOCUMENT_TYPES.map((type) => (
                <label key={type} className="flex cursor-pointer items-center gap-2.5 rounded-lg border border-slate-200 px-3 py-2 text-sm hover:bg-slate-50 has-checked:border-brand-400 has-checked:bg-brand-50">
                  <Checkbox value={type} {...form.register('requestedDocuments')} />
                  {DOCUMENT_TYPE_META[type].label}
                </label>
              ))}
            </div>
            {errors.requestedDocuments && <p className="mt-1.5 text-xs font-medium text-rose-600">{errors.requestedDocuments.message}</p>}
          </fieldset>
        )}

        {action === 'APPROVE' && (
          <>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field
                label="Sanctioned amount"
                required
                error={errors.sanctionedAmount?.message}
                hint={`Requested ${formatINR(application.loan.amount)}`}
              >
                {(a) => (
                  <InputGroup prefix="₹">
                    <Input
                      {...a}
                      type="number"
                      inputMode="numeric"
                      min={LIMITS.loanAmount.min}
                      max={application.loan.amount}
                      step={1000}
                      {...form.register('sanctionedAmount', { valueAsNumber: true })}
                    />
                  </InputGroup>
                )}
              </Field>
              <Field label="Interest rate" required error={errors.interestRate?.message} hint={`${LIMITS.interestRate.min}–${LIMITS.interestRate.max}% p.a.`}>
                {(a) => (
                  <InputGroup suffix="% p.a.">
                    <Input
                      {...a}
                      type="number"
                      inputMode="decimal"
                      step={0.25}
                      min={LIMITS.interestRate.min}
                      max={LIMITS.interestRate.max}
                      {...form.register('interestRate', { valueAsNumber: true })}
                    />
                  </InputGroup>
                )}
              </Field>
            </div>
            {emi > 0 && (
              <div className="rounded-lg bg-slate-50 px-4 py-3 text-sm">
                <span className="text-slate-500">Customer EMI over {application.loan.tenureMonths} months: </span>
                <span className="tabular font-semibold text-slate-900">{formatINR(emi)}</span>
                <span className="text-slate-500">
                  {' '}
                  · {Math.round((emi / application.applicant.monthlyIncome) * 100)}% of monthly income
                </span>
              </div>
            )}
          </>
        )}

        {action === 'FORWARD_TO_CREDIT' && (
          <Alert tone="info">
            The server checks that every mandatory document (PAN, Aadhaar, income proof, bank statement) is verified.
          </Alert>
        )}

        {copy.remarks !== 'none' && (
          <Field
            label={copy.remarksLabel ?? 'Remarks'}
            required={copy.remarks === 'required'}
            error={errors.remarks?.message}
            hint={copy.remarks === 'required' ? 'At least 10 characters. Saved in the audit trail.' : 'Saved in the audit trail.'}
          >
            {(a) => <Textarea {...a} rows={3} maxLength={500} {...form.register('remarks')} />}
          </Field>
        )}
      </form>
    </Dialog>
  )
}
