/**
 * Validation rules from docs/api-contract.md, written once with Zod.
 * Used by the forms (client-side validation) and by the mock API
 * (server-side validation), so both always agree.
 */
import { z } from 'zod'
import {
  DOCUMENT_TYPES,
  EMPLOYMENT_TYPES,
  LOAN_PURPOSES,
  ROLES,
  STAFF_ROLES,
} from '@/types/enums'

export const LIMITS = {
  loanAmount: { min: 10_000, max: 5_000_000 },
  tenureMonths: { min: 6, max: 84 },
  monthlyIncome: { min: 15_000 },
  age: { min: 21, max: 60 },
  interestRate: { min: 8, max: 36 },
  file: { maxBytes: 5 * 1024 * 1024, mimeTypes: ['application/pdf', 'image/jpeg', 'image/png'] },
} as const

const PAN_RE = /^[A-Z]{5}[0-9]{4}[A-Z]$/
const PHONE_RE = /^[6-9][0-9]{9}$/
const PINCODE_RE = /^[1-9][0-9]{5}$/
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/

const trimmed = (min: number, max: number, label: string) =>
  z
    .string({ error: `${label} is required` })
    .trim()
    .min(min, min <= 1 ? `${label} is required` : `${label} must be at least ${min} characters`)
    .max(max, `${label} must be at most ${max} characters`)

const email = z.string({ error: 'Email is required' }).trim().toLowerCase().pipe(z.email('Enter a valid email address'))
const phone = z.string({ error: 'Phone is required' }).trim().regex(PHONE_RE, 'Enter a valid 10-digit mobile number')
const password = z
  .string({ error: 'Password is required' })
  .min(8, 'Password must be at least 8 characters')
  .regex(/[A-Za-z]/, 'Password must contain a letter')
  .regex(/[0-9]/, 'Password must contain a number')

const integer = (label: string) =>
  z.number({ error: `${label} is required` }).int(`${label} must be a whole number`)

export function ageOn(dateOfBirth: string, today: Date = new Date()): number {
  const dob = new Date(`${dateOfBirth}T00:00:00Z`)
  let age = today.getUTCFullYear() - dob.getUTCFullYear()
  const m = today.getUTCMonth() - dob.getUTCMonth()
  if (m < 0 || (m === 0 && today.getUTCDate() < dob.getUTCDate())) age--
  return age
}

/* ---------- Auth ---------- */

export const loginSchema = z.object({
  email,
  password: z.string().min(1, 'Password is required'),
})

export const registerSchema = z.object({
  name: trimmed(2, 100, 'Name'),
  email,
  phone,
  password,
})

/* ---------- Application ---------- */

export const addressSchema = z.object({
  line1: trimmed(1, 200, 'Address line 1'),
  line2: z.string().trim().max(200, 'Address line 2 must be at most 200 characters').optional().nullable(),
  city: trimmed(1, 200, 'City'),
  state: trimmed(1, 200, 'State'),
  pincode: z.string({ error: 'PIN code is required' }).trim().regex(PINCODE_RE, 'Enter a valid 6-digit PIN code'),
})

export const applicantSchema = z
  .object({
    fullName: trimmed(2, 100, 'Full name'),
    dateOfBirth: z
      .string({ error: 'Date of birth is required' })
      .regex(DATE_RE, 'Date of birth is required')
      .refine((value) => {
        const age = ageOn(value)
        return age >= LIMITS.age.min && age <= LIMITS.age.max
      }, `Applicant must be between ${LIMITS.age.min} and ${LIMITS.age.max} years old`),
    pan: z
      .string({ error: 'PAN is required' })
      .trim()
      .toUpperCase()
      .regex(PAN_RE, 'Enter a valid PAN (e.g. ABCDE1234F)'),
    phone,
    email,
    address: addressSchema,
    employmentType: z.enum(EMPLOYMENT_TYPES, { error: 'Select employment type' }),
    employerName: z.string().trim().max(200).optional().nullable(),
    monthlyIncome: integer('Monthly income').min(
      LIMITS.monthlyIncome.min,
      `Minimum monthly income is ₹${LIMITS.monthlyIncome.min.toLocaleString('en-IN')}`,
    ),
  })
  .superRefine((value, ctx) => {
    if (value.employmentType === 'SALARIED' && !value.employerName?.trim()) {
      ctx.addIssue({ code: 'custom', path: ['employerName'], message: 'Employer name is required for salaried applicants' })
    }
  })

export const loanSchema = z.object({
  amount: integer('Loan amount')
    .min(LIMITS.loanAmount.min, `Minimum loan amount is ₹${LIMITS.loanAmount.min.toLocaleString('en-IN')}`)
    .max(LIMITS.loanAmount.max, `Maximum loan amount is ₹${LIMITS.loanAmount.max.toLocaleString('en-IN')}`),
  tenureMonths: integer('Tenure')
    .min(LIMITS.tenureMonths.min, `Tenure must be at least ${LIMITS.tenureMonths.min} months`)
    .max(LIMITS.tenureMonths.max, `Tenure must be at most ${LIMITS.tenureMonths.max} months`),
  purpose: z.enum(LOAN_PURPOSES, { error: 'Select a loan purpose' }),
})

export const createApplicationSchema = z.object({
  applicant: applicantSchema,
  loan: loanSchema,
})

/* ---------- Workflow actions ---------- */

const version = z.number({ error: 'version is required' }).int().min(1)
const requiredRemarks = z
  .string({ error: 'Remarks are required' })
  .trim()
  .min(10, 'Remarks must be at least 10 characters')
  .max(500, 'Remarks must be at most 500 characters')
const optionalRemarks = z.string().trim().max(500, 'Remarks must be at most 500 characters').optional()

export const actionSchemas = {
  START_OPS_REVIEW: z.object({ version, remarks: optionalRemarks }),
  REQUEST_DOCUMENTS: z.object({
    version,
    remarks: requiredRemarks,
    requestedDocuments: z
      .array(z.enum(DOCUMENT_TYPES), { error: 'Select at least one document' })
      .min(1, 'Select at least one document')
      .refine((list) => new Set(list).size === list.length, 'Duplicate document types'),
  }),
  RESUBMIT_DOCUMENTS: z.object({ version, remarks: optionalRemarks }),
  FORWARD_TO_CREDIT: z.object({ version, remarks: optionalRemarks }),
  APPROVE: z.object({
    version,
    remarks: requiredRemarks,
    sanctionedAmount: integer('Sanctioned amount').min(LIMITS.loanAmount.min, `Minimum is ₹${LIMITS.loanAmount.min.toLocaleString('en-IN')}`),
    interestRate: z
      .number({ error: 'Interest rate is required' })
      .min(LIMITS.interestRate.min, `Interest rate must be at least ${LIMITS.interestRate.min}%`)
      .max(LIMITS.interestRate.max, `Interest rate must be at most ${LIMITS.interestRate.max}%`)
      .refine((n) => Math.round(n * 100) === n * 100, 'At most 2 decimal places'),
  }),
  REJECT: z.object({ version, remarks: requiredRemarks }),
  MARK_READY_FOR_DISBURSEMENT: z.object({ version, remarks: optionalRemarks }),
} as const

/* ---------- Documents ---------- */

export const reviewDocumentSchema = z
  .object({
    status: z.enum(['VERIFIED', 'REJECTED'], { error: 'Select verified or rejected' }),
    remarks: z.string().trim().max(300, 'Remarks must be at most 300 characters').optional(),
  })
  .superRefine((value, ctx) => {
    if (value.status === 'REJECTED' && (value.remarks?.length ?? 0) < 5) {
      ctx.addIssue({ code: 'custom', path: ['remarks'], message: 'Give a reason (at least 5 characters)' })
    }
  })

/* ---------- Users ---------- */

export const createUserSchema = z.object({
  name: trimmed(2, 100, 'Name'),
  email,
  phone,
  role: z.enum(STAFF_ROLES, { error: 'Select a role' }),
  password,
})

export const updateUserSchema = z
  .object({
    name: trimmed(2, 100, 'Name').optional(),
    phone: phone.optional(),
    role: z.enum(ROLES).optional(),
    isActive: z.boolean().optional(),
  })
  .strict()

export type LoginInput = z.infer<typeof loginSchema>
export type RegisterInput = z.infer<typeof registerSchema>
export type CreateApplicationInput = z.infer<typeof createApplicationSchema>
export type ApplicantInput = z.infer<typeof applicantSchema>
export type LoanInput = z.infer<typeof loanSchema>
export type ReviewDocumentInput = z.infer<typeof reviewDocumentSchema>
export type CreateUserInput = z.infer<typeof createUserSchema>
export type UpdateUserInput = z.infer<typeof updateUserSchema>
