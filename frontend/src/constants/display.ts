/**
 * Presentation metadata for contract enums: labels, tones and icons.
 * Business rules live on the server; this file only decides how things look.
 */
import {
  BadgeCheck,
  Ban,
  CheckCircle2,
  FileSearch,
  FileWarning,
  Inbox,
  Landmark,
  type LucideIcon,
  Scale,
} from 'lucide-react'
import type {
  ApplicationStatus,
  DocumentStatus,
  DocumentType,
  EmploymentType,
  LoanPurpose,
  Role,
  TimelineAction,
  WorkflowAction,
} from '@/types/enums'

export type Tone = 'neutral' | 'info' | 'warning' | 'progress' | 'success' | 'danger' | 'brand'

export const ROLE_LABEL: Record<Role, string> = {
  CUSTOMER: 'Customer',
  OPS: 'Operations Executive',
  CREDIT: 'Credit Manager',
  ADMIN: 'Admin',
}

export const ROLE_SHORT_LABEL: Record<Role, string> = {
  CUSTOMER: 'Customer',
  OPS: 'Operations',
  CREDIT: 'Credit',
  ADMIN: 'Admin',
}

export const STATUS_META: Record<
  ApplicationStatus,
  { label: string; tone: Tone; icon: LucideIcon; customerHint: string }
> = {
  SUBMITTED: {
    label: 'Submitted',
    tone: 'neutral',
    icon: Inbox,
    customerHint: 'We have received your application. An operations executive will pick it up shortly.',
  },
  UNDER_OPS_REVIEW: {
    label: 'Under Operations Review',
    tone: 'info',
    icon: FileSearch,
    customerHint: 'Our operations team is verifying your details and documents.',
  },
  PENDING_DOCUMENTS: {
    label: 'Pending Documents',
    tone: 'warning',
    icon: FileWarning,
    customerHint: 'We need a few more documents from you. Upload them and resubmit your application.',
  },
  UNDER_CREDIT_REVIEW: {
    label: 'Under Credit Review',
    tone: 'progress',
    icon: Scale,
    customerHint: 'Your documents are verified. A credit manager is evaluating your application.',
  },
  APPROVED: {
    label: 'Approved',
    tone: 'success',
    icon: CheckCircle2,
    customerHint: 'Congratulations! Your loan is approved and is being prepared for disbursement.',
  },
  REJECTED: {
    label: 'Rejected',
    tone: 'danger',
    icon: Ban,
    customerHint: 'Unfortunately we could not approve this application. You may apply again.',
  },
  READY_FOR_DISBURSEMENT: {
    label: 'Ready for Disbursement',
    tone: 'brand',
    icon: Landmark,
    customerHint: 'Your loan has been handed over for disbursement to your bank account.',
  },
}

export const ACTION_META: Record<
  WorkflowAction,
  { label: string; verb: string; variant: 'primary' | 'secondary' | 'danger' | 'success' }
> = {
  START_OPS_REVIEW: { label: 'Start review', verb: 'started operations review', variant: 'primary' },
  REQUEST_DOCUMENTS: { label: 'Request documents', verb: 'requested documents', variant: 'secondary' },
  RESUBMIT_DOCUMENTS: { label: 'Resubmit for review', verb: 'resubmitted documents', variant: 'primary' },
  FORWARD_TO_CREDIT: { label: 'Forward to credit', verb: 'forwarded to credit', variant: 'primary' },
  APPROVE: { label: 'Approve', verb: 'approved the application', variant: 'success' },
  REJECT: { label: 'Reject', verb: 'rejected the application', variant: 'danger' },
  MARK_READY_FOR_DISBURSEMENT: {
    label: 'Mark ready for disbursement',
    verb: 'marked ready for disbursement',
    variant: 'primary',
  },
}

export const TIMELINE_ACTION_LABEL: Record<TimelineAction, string> = {
  SUBMIT: 'Application submitted',
  START_OPS_REVIEW: 'Operations review started',
  REQUEST_DOCUMENTS: 'Documents requested',
  RESUBMIT_DOCUMENTS: 'Documents resubmitted',
  FORWARD_TO_CREDIT: 'Forwarded to credit',
  APPROVE: 'Approved',
  REJECT: 'Rejected',
  MARK_READY_FOR_DISBURSEMENT: 'Ready for disbursement',
}

export const DOCUMENT_TYPE_META: Record<DocumentType, { label: string; hint: string; mandatory: boolean }> = {
  PAN_CARD: { label: 'PAN Card', hint: 'Clear scan of front side', mandatory: true },
  AADHAAR_CARD: { label: 'Aadhaar Card', hint: 'Front and back in one file', mandatory: true },
  INCOME_PROOF: { label: 'Income Proof', hint: 'Last 3 salary slips or latest ITR', mandatory: true },
  BANK_STATEMENT: { label: 'Bank Statement', hint: 'Last 6 months', mandatory: true },
  PHOTO: { label: 'Passport Photo', hint: 'Recent, plain background', mandatory: false },
  OTHER: { label: 'Other', hint: 'Any supporting document', mandatory: false },
}

export const DOCUMENT_STATUS_META: Record<DocumentStatus, { label: string; tone: Tone; icon: LucideIcon }> = {
  UPLOADED: { label: 'Awaiting review', tone: 'neutral', icon: Inbox },
  VERIFIED: { label: 'Verified', tone: 'success', icon: BadgeCheck },
  REJECTED: { label: 'Rejected', tone: 'danger', icon: Ban },
}

export const EMPLOYMENT_LABEL: Record<EmploymentType, string> = {
  SALARIED: 'Salaried',
  SELF_EMPLOYED: 'Self-employed',
}

export const PURPOSE_LABEL: Record<LoanPurpose, string> = {
  PERSONAL: 'Personal',
  EDUCATION: 'Education',
  MEDICAL: 'Medical',
  HOME_RENOVATION: 'Home renovation',
  BUSINESS: 'Business',
  OTHER: 'Other',
}

/** Tailwind classes per tone — used by Badge and other tone-aware components. */
export const TONE_CLASSES: Record<Tone, { badge: string; dot: string; soft: string; icon: string }> = {
  neutral: {
    badge: 'bg-slate-100 text-slate-700 ring-slate-200',
    dot: 'bg-slate-400',
    soft: 'bg-slate-50 border-slate-200',
    icon: 'text-slate-500',
  },
  info: {
    badge: 'bg-sky-50 text-sky-800 ring-sky-200',
    dot: 'bg-sky-500',
    soft: 'bg-sky-50 border-sky-200',
    icon: 'text-sky-600',
  },
  warning: {
    badge: 'bg-amber-50 text-amber-800 ring-amber-200',
    dot: 'bg-amber-500',
    soft: 'bg-amber-50 border-amber-200',
    icon: 'text-amber-600',
  },
  progress: {
    badge: 'bg-violet-50 text-violet-800 ring-violet-200',
    dot: 'bg-violet-500',
    soft: 'bg-violet-50 border-violet-200',
    icon: 'text-violet-600',
  },
  success: {
    badge: 'bg-emerald-50 text-emerald-800 ring-emerald-200',
    dot: 'bg-emerald-500',
    soft: 'bg-emerald-50 border-emerald-200',
    icon: 'text-emerald-600',
  },
  danger: {
    badge: 'bg-rose-50 text-rose-800 ring-rose-200',
    dot: 'bg-rose-500',
    soft: 'bg-rose-50 border-rose-200',
    icon: 'text-rose-600',
  },
  brand: {
    badge: 'bg-brand-50 text-brand-800 ring-brand-200',
    dot: 'bg-brand-600',
    soft: 'bg-brand-50 border-brand-200',
    icon: 'text-brand-700',
  },
}
