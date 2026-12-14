/**
 * Demo data. Applications are produced by *replaying workflow actions* through
 * the transition table, so every record has a consistent status, version,
 * history, assignment and document state, exactly as if users had clicked
 * through the app.
 */
import type { DocumentStatus, DocumentType, EmploymentType, LoanPurpose, WorkflowAction } from '../src/domain/enums.js'
import type { Applicant } from '../src/domain/models.js'
import type { ApplicationRecord, DbState, DocumentRecord, HistoryRecord, UserRecord } from '../src/domain/records.js'
import { getTransition, mockBureauScore } from '../src/domain/workflow.js'

const HOUR = 60 * 60 * 1000
const DAY = 24 * HOUR

interface CustomerSeed {
  key: string
  name: string
  email: string
  phone: string
  dob: string
  pan: string
  city: string
  state: string
  pincode: string
  employmentType: EmploymentType
  employerName?: string
  monthlyIncome: number
}

const CUSTOMERS: CustomerSeed[] = [
  { key: 'ravi', name: 'Ravi Kumar', email: 'customer@example.com', phone: '9876543210', dob: '1992-04-18', pan: 'BKRPK4821L', city: 'Indore', state: 'Madhya Pradesh', pincode: '452001', employmentType: 'SALARIED', employerName: 'Infobeans Technologies', monthlyIncome: 78000 },
  { key: 'neha', name: 'Neha Gupta', email: 'neha@example.com', phone: '9812345678', dob: '1990-09-02', pan: 'AGNPG7310Q', city: 'Pune', state: 'Maharashtra', pincode: '411001', employmentType: 'SALARIED', employerName: 'Persistent Systems', monthlyIncome: 115000 },
  { key: 'arjun', name: 'Arjun Singh', email: 'arjun.singh@example.com', phone: '9823456701', dob: '1995-01-25', pan: 'CXSPS1123K', city: 'Jaipur', state: 'Rajasthan', pincode: '302001', employmentType: 'SALARIED', employerName: 'Genpact', monthlyIncome: 52000 },
  { key: 'meera', name: 'Meera Nair', email: 'meera.nair@example.com', phone: '9745612389', dob: '1988-06-11', pan: 'DLNPN5567M', city: 'Kochi', state: 'Kerala', pincode: '682001', employmentType: 'SELF_EMPLOYED', monthlyIncome: 95000 },
  { key: 'vikram', name: 'Vikram Joshi', email: 'vikram.joshi@example.com', phone: '9890011223', dob: '1985-12-30', pan: 'EVJPJ9087R', city: 'Nagpur', state: 'Maharashtra', pincode: '440001', employmentType: 'SALARIED', employerName: 'Tata Consultancy Services', monthlyIncome: 135000 },
  { key: 'ananya', name: 'Ananya Das', email: 'ananya.das@example.com', phone: '9831122334', dob: '1997-03-14', pan: 'FADPD2234C', city: 'Kolkata', state: 'West Bengal', pincode: '700001', employmentType: 'SALARIED', employerName: 'ITC Limited', monthlyIncome: 61000 },
  { key: 'karan', name: 'Karan Malhotra', email: 'karan.m@example.com', phone: '9810098765', dob: '1991-08-08', pan: 'GKMPM6612D', city: 'New Delhi', state: 'Delhi', pincode: '110001', employmentType: 'SELF_EMPLOYED', monthlyIncome: 160000 },
  { key: 'pooja', name: 'Pooja Reddy', email: 'pooja.reddy@example.com', phone: '9848012345', dob: '1993-11-19', pan: 'HPRPR3345E', city: 'Hyderabad', state: 'Telangana', pincode: '500001', employmentType: 'SALARIED', employerName: 'Deloitte', monthlyIncome: 98000 },
  { key: 'suresh', name: 'Suresh Patil', email: 'suresh.patil@example.com', phone: '9822334455', dob: '1982-02-05', pan: 'JSPPP7789F', city: 'Kolhapur', state: 'Maharashtra', pincode: '416001', employmentType: 'SELF_EMPLOYED', monthlyIncome: 42000 },
  { key: 'fatima', name: 'Fatima Khan', email: 'fatima.khan@example.com', phone: '9867543210', dob: '1994-07-21', pan: 'KFKPK4456G', city: 'Lucknow', state: 'Uttar Pradesh', pincode: '226001', employmentType: 'SALARIED', employerName: 'HCL Technologies', monthlyIncome: 72000 },
  { key: 'deepak', name: 'Deepak Yadav', email: 'deepak.yadav@example.com', phone: '9934567812', dob: '1989-10-03', pan: 'LDYPY8890H', city: 'Patna', state: 'Bihar', pincode: '800001', employmentType: 'SALARIED', employerName: 'State Bank of India', monthlyIncome: 88000 },
  { key: 'lakshmi', name: 'Lakshmi Menon', email: 'lakshmi.menon@example.com', phone: '9944556677', dob: '1987-05-27', pan: 'MLMPM1278J', city: 'Chennai', state: 'Tamil Nadu', pincode: '600001', employmentType: 'SALARIED', employerName: 'Zoho Corporation', monthlyIncome: 145000 },
  { key: 'rohan', name: 'Rohan Kapoor', email: 'rohan.kapoor@example.com', phone: '9811122233', dob: '1996-12-09', pan: 'NRKPK9901K', city: 'Chandigarh', state: 'Chandigarh', pincode: '160017', employmentType: 'SALARIED', employerName: 'Infosys', monthlyIncome: 67000 },
  { key: 'ishaan', name: 'Ishaan Bose', email: 'ishaan.bose@example.com', phone: '9830011122', dob: '1999-04-01', pan: 'PIBPB3321L', city: 'Bhubaneswar', state: 'Odisha', pincode: '751001', employmentType: 'SELF_EMPLOYED', monthlyIncome: 24000 },
]

const STAFF: Array<Omit<UserRecord, 'createdAt' | 'isActive'> & { isActive?: boolean }> = [
  { id: 'u-admin', name: 'Kavita Rao', email: 'admin@vallabhi.in', phone: '9000000001', role: 'ADMIN', password: 'Admin@123' },
  { id: 'u-ops', name: 'Priya Sharma', email: 'ops@vallabhi.in', phone: '9000000002', role: 'OPS', password: 'Ops@1234' },
  { id: 'u-ops2', name: 'Rahul Mehta', email: 'rahul.ops@vallabhi.in', phone: '9000000003', role: 'OPS', password: 'Ops@1234' },
  { id: 'u-credit', name: 'Amit Verma', email: 'credit@vallabhi.in', phone: '9000000004', role: 'CREDIT', password: 'Credit@123' },
  { id: 'u-credit2', name: 'Sneha Iyer', email: 'sneha.credit@vallabhi.in', phone: '9000000005', role: 'CREDIT', password: 'Credit@123' },
  { id: 'u-ops3', name: 'Manoj Tiwari', email: 'manoj.ops@vallabhi.in', phone: '9000000006', role: 'OPS', password: 'Ops@1234', isActive: false },
]

type Actor = 'customer' | 'u-ops' | 'u-ops2' | 'u-credit' | 'u-credit2'

interface Step {
  action: WorkflowAction
  by: Actor
  /** Hours after the previous step. */
  after: number
  remarks?: string
  requestedDocuments?: DocumentType[]
  sanctionedAmount?: number
  interestRate?: number
}

interface DocSeed {
  type: DocumentType
  status: DocumentStatus
  remarks?: string
  /** Uploaded in response to a document request (after the given step index). */
  afterStep?: number
}

interface Scenario {
  customer: string
  daysAgo: number
  amount: number
  tenureMonths: number
  purpose: LoanPurpose
  docs: DocSeed[]
  steps: Step[]
}

const ALL_VERIFIED: DocSeed[] = [
  { type: 'PAN_CARD', status: 'VERIFIED' },
  { type: 'AADHAAR_CARD', status: 'VERIFIED' },
  { type: 'INCOME_PROOF', status: 'VERIFIED' },
  { type: 'BANK_STATEMENT', status: 'VERIFIED' },
]

const ALL_UPLOADED: DocSeed[] = ALL_VERIFIED.map((d) => ({ ...d, status: 'UPLOADED' }))

const TO_CREDIT = (ops: Actor = 'u-ops'): Step[] => [
  { action: 'START_OPS_REVIEW', by: ops, after: 3 },
  { action: 'FORWARD_TO_CREDIT', by: ops, after: 20, remarks: 'KYC and income documents verified.' },
]

const SCENARIOS: Scenario[] = [
  // ---- Submitted ----
  { customer: 'arjun', daysAgo: 0.15, amount: 300000, tenureMonths: 24, purpose: 'PERSONAL', docs: ALL_UPLOADED, steps: [] },
  {
    customer: 'meera', daysAgo: 1.2, amount: 1200000, tenureMonths: 60, purpose: 'BUSINESS',
    docs: ALL_UPLOADED.filter((d) => d.type !== 'BANK_STATEMENT'), steps: [],
  },
  // ---- Under ops review ----
  {
    customer: 'vikram', daysAgo: 2, amount: 800000, tenureMonths: 48, purpose: 'HOME_RENOVATION',
    docs: [
      { type: 'PAN_CARD', status: 'VERIFIED' },
      { type: 'AADHAAR_CARD', status: 'VERIFIED' },
      { type: 'INCOME_PROOF', status: 'UPLOADED' },
      { type: 'BANK_STATEMENT', status: 'UPLOADED' },
      { type: 'PHOTO', status: 'UPLOADED' },
    ],
    steps: [{ action: 'START_OPS_REVIEW', by: 'u-ops', after: 5 }],
  },
  {
    customer: 'ananya', daysAgo: 1.6, amount: 150000, tenureMonths: 12, purpose: 'MEDICAL', docs: ALL_UPLOADED,
    steps: [{ action: 'START_OPS_REVIEW', by: 'u-ops2', after: 2 }],
  },
  // ---- Pending documents ----
  {
    customer: 'ravi', daysAgo: 3, amount: 500000, tenureMonths: 36, purpose: 'PERSONAL',
    docs: [
      { type: 'PAN_CARD', status: 'VERIFIED' },
      { type: 'AADHAAR_CARD', status: 'VERIFIED' },
      { type: 'INCOME_PROOF', status: 'VERIFIED' },
      { type: 'BANK_STATEMENT', status: 'REJECTED', remarks: 'Statement is older than 6 months' },
    ],
    steps: [
      { action: 'START_OPS_REVIEW', by: 'u-ops', after: 4 },
      { action: 'REQUEST_DOCUMENTS', by: 'u-ops', after: 18, requestedDocuments: ['BANK_STATEMENT'], remarks: 'Please upload bank statement for the last 6 months (Jun–Nov).' },
    ],
  },
  {
    customer: 'karan', daysAgo: 4, amount: 2000000, tenureMonths: 60, purpose: 'BUSINESS',
    docs: [
      { type: 'PAN_CARD', status: 'VERIFIED' },
      { type: 'AADHAAR_CARD', status: 'VERIFIED' },
      { type: 'INCOME_PROOF', status: 'REJECTED', remarks: 'ITR for latest assessment year missing' },
      { type: 'BANK_STATEMENT', status: 'VERIFIED' },
    ],
    steps: [
      { action: 'START_OPS_REVIEW', by: 'u-ops2', after: 6 },
      { action: 'REQUEST_DOCUMENTS', by: 'u-ops2', after: 24, requestedDocuments: ['INCOME_PROOF'], remarks: 'Upload ITR acknowledgement for AY 2026-27 along with computation.' },
    ],
  },
  // ---- Under credit review ----
  { customer: 'pooja', daysAgo: 5, amount: 700000, tenureMonths: 36, purpose: 'EDUCATION', docs: ALL_VERIFIED, steps: TO_CREDIT('u-ops') },
  { customer: 'suresh', daysAgo: 6, amount: 400000, tenureMonths: 48, purpose: 'BUSINESS', docs: ALL_VERIFIED, steps: TO_CREDIT('u-ops2') },
  {
    customer: 'fatima', daysAgo: 8, amount: 350000, tenureMonths: 24, purpose: 'PERSONAL',
    docs: [
      { type: 'PAN_CARD', status: 'VERIFIED' },
      { type: 'AADHAAR_CARD', status: 'REJECTED', remarks: 'Back side not visible' },
      { type: 'AADHAAR_CARD', status: 'VERIFIED', afterStep: 1 },
      { type: 'INCOME_PROOF', status: 'VERIFIED' },
      { type: 'BANK_STATEMENT', status: 'VERIFIED' },
    ],
    steps: [
      { action: 'START_OPS_REVIEW', by: 'u-ops', after: 2 },
      { action: 'REQUEST_DOCUMENTS', by: 'u-ops', after: 6, requestedDocuments: ['AADHAAR_CARD'], remarks: 'Aadhaar back side is not visible. Upload both sides.' },
      { action: 'RESUBMIT_DOCUMENTS', by: 'customer', after: 26, remarks: 'Uploaded both sides in one PDF.' },
      { action: 'FORWARD_TO_CREDIT', by: 'u-ops', after: 5, remarks: 'All documents verified after resubmission.' },
    ],
  },
  // ---- Approved ----
  {
    customer: 'deepak', daysAgo: 9, amount: 600000, tenureMonths: 48, purpose: 'HOME_RENOVATION', docs: ALL_VERIFIED,
    steps: [...TO_CREDIT('u-ops'), { action: 'APPROVE', by: 'u-credit', after: 30, sanctionedAmount: 600000, interestRate: 12.5, remarks: 'Stable salaried income, bureau score healthy, FOIR within 40%.' }],
  },
  {
    customer: 'lakshmi', daysAgo: 11, amount: 1500000, tenureMonths: 60, purpose: 'EDUCATION', docs: ALL_VERIFIED,
    steps: [...TO_CREDIT('u-ops2'), { action: 'APPROVE', by: 'u-credit2', after: 40, sanctionedAmount: 1200000, interestRate: 11.75, remarks: 'Approved with reduced amount based on FOIR limits.' }],
  },
  // ---- Ready for disbursement ----
  {
    customer: 'neha', daysAgo: 21, amount: 900000, tenureMonths: 36, purpose: 'PERSONAL', docs: ALL_VERIFIED,
    steps: [
      ...TO_CREDIT('u-ops'),
      { action: 'APPROVE', by: 'u-credit', after: 26, sanctionedAmount: 900000, interestRate: 11.25, remarks: 'Excellent credit profile, long employment tenure.' },
      { action: 'MARK_READY_FOR_DISBURSEMENT', by: 'u-credit', after: 4 },
    ],
  },
  {
    customer: 'rohan', daysAgo: 16, amount: 250000, tenureMonths: 18, purpose: 'MEDICAL', docs: ALL_VERIFIED,
    steps: [
      ...TO_CREDIT('u-ops2'),
      { action: 'APPROVE', by: 'u-credit2', after: 12, sanctionedAmount: 250000, interestRate: 13.5, remarks: 'Medical emergency, fast-tracked. Profile acceptable.' },
      { action: 'MARK_READY_FOR_DISBURSEMENT', by: 'u-credit2', after: 3 },
    ],
  },
  // ---- Rejected ----
  {
    customer: 'ravi', daysAgo: 45, amount: 1000000, tenureMonths: 60, purpose: 'BUSINESS', docs: ALL_VERIFIED,
    steps: [...TO_CREDIT('u-ops'), { action: 'REJECT', by: 'u-credit', after: 30, remarks: 'Requested amount too high for declared income; FOIR exceeds 60%.' }],
  },
  {
    customer: 'ishaan', daysAgo: 13, amount: 800000, tenureMonths: 36, purpose: 'BUSINESS', docs: ALL_VERIFIED,
    steps: [...TO_CREDIT('u-ops2'), { action: 'REJECT', by: 'u-credit', after: 20, remarks: 'Business vintage under 1 year and insufficient banking turnover.' }],
  },
]

// ---------------------------------------------------------------------------
// Historical closed applications (25–360 days ago) so the dashboard trends,
// approval rate and turnaround have a believable year of history behind them.
// Generated with a seeded PRNG: identical on every run and in tests.
// ---------------------------------------------------------------------------

function mulberry32(seed: number) {
  let a = seed
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const FIRST_NAMES = ['Aditya', 'Sanjana', 'Rakesh', 'Divya', 'Manish', 'Kavya', 'Nikhil', 'Shreya', 'Gaurav', 'Ritika', 'Harsh', 'Priyanka', 'Siddharth', 'Tanvi', 'Varun', 'Aisha', 'Mohit', 'Bhavna', 'Kunal', 'Swati']
const LAST_NAMES = ['Agarwal', 'Bansal', 'Chopra', 'Dubey', 'Saxena', 'Pillai', 'Rathore', 'Shetty', 'Trivedi', 'Kulkarni', 'Mishra', 'Bhatt', 'Sinha', 'Chauhan']
const CITIES = [
  { city: 'Bhopal', state: 'Madhya Pradesh', pincode: '462001' },
  { city: 'Ahmedabad', state: 'Gujarat', pincode: '380001' },
  { city: 'Bengaluru', state: 'Karnataka', pincode: '560001' },
  { city: 'Mumbai', state: 'Maharashtra', pincode: '400001' },
  { city: 'Gurugram', state: 'Haryana', pincode: '122001' },
  { city: 'Coimbatore', state: 'Tamil Nadu', pincode: '641001' },
  { city: 'Surat', state: 'Gujarat', pincode: '395003' },
  { city: 'Noida', state: 'Uttar Pradesh', pincode: '201301' },
]
const EMPLOYERS = ['Wipro', 'Tech Mahindra', 'HDFC Bank', 'Larsen & Toubro', 'Accenture', 'Reliance Retail', 'Capgemini', 'Asian Paints']
const PURPOSES: LoanPurpose[] = ['PERSONAL', 'PERSONAL', 'EDUCATION', 'MEDICAL', 'HOME_RENOVATION', 'BUSINESS', 'BUSINESS', 'OTHER']
const REJECT_REASONS = [
  'FOIR exceeds policy limit for the requested amount.',
  'Bureau report shows recent delinquencies on an existing loan.',
  'Income could not be established from the bank statement.',
  'Business vintage below the 2-year policy minimum.',
]
const LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ'

export const HISTORY_SIZE = 40

function buildHistory(size: number) {
  const rand = mulberry32(20261212)
  const pick = <T,>(list: readonly T[]) => list[Math.floor(rand() * list.length)]!
  const between = (min: number, max: number) => min + rand() * (max - min)
  const customers: CustomerSeed[] = []
  const scenarios: Scenario[] = []

  for (let i = 0; i < size; i++) {
    const first = pick(FIRST_NAMES)
    const last = pick(LAST_NAMES)
    const place = pick(CITIES)
    const salaried = rand() < 0.7
    const key = `hist${i}`
    const letter = () => LETTERS[Math.floor(rand() * LETTERS.length)]
    customers.push({
      key,
      name: `${first} ${last}`,
      email: `${first}.${last}.${i}@example.com`.toLowerCase(),
      phone: `9${String(100000000 + Math.floor(rand() * 899999999)).slice(0, 9)}`,
      dob: `${1975 + Math.floor(rand() * 25)}-0${1 + Math.floor(rand() * 9)}-1${Math.floor(rand() * 9)}`,
      pan: `${letter()}${letter()}${letter()}P${last[0]}${1000 + Math.floor(rand() * 8999)}${letter()}`,
      ...place,
      employmentType: salaried ? 'SALARIED' : 'SELF_EMPLOYED',
      employerName: salaried ? pick(EMPLOYERS) : undefined,
      monthlyIncome: Math.round(between(30000, 180000) / 1000) * 1000,
    })

    // Skewed toward recent months: lending books usually grow.
    const daysAgo = 25 + Math.pow(rand(), 1.25) * 335
    const amount = Math.round(between(100000, 2500000) / 25000) * 25000
    const ops: Actor = rand() < 0.55 ? 'u-ops' : 'u-ops2'
    const credit: Actor = rand() < 0.6 ? 'u-credit' : 'u-credit2'
    const approve = rand() < 0.72
    const docRequest = rand() < 0.25

    const steps: Step[] = [{ action: 'START_OPS_REVIEW', by: ops, after: between(2, 14) }]
    const docs: DocSeed[] = docRequest
      ? [...ALL_VERIFIED.filter((d) => d.type !== 'BANK_STATEMENT'), { type: 'BANK_STATEMENT', status: 'REJECTED', remarks: 'Statement incomplete' }, { type: 'BANK_STATEMENT', status: 'VERIFIED', afterStep: 1 }]
      : ALL_VERIFIED
    if (docRequest) {
      steps.push(
        { action: 'REQUEST_DOCUMENTS', by: ops, after: between(6, 24), requestedDocuments: ['BANK_STATEMENT'], remarks: 'Please upload a complete 6-month bank statement.' },
        { action: 'RESUBMIT_DOCUMENTS', by: 'customer', after: between(20, 72), remarks: 'Uploaded the full statement.' },
      )
    }
    steps.push({ action: 'FORWARD_TO_CREDIT', by: ops, after: between(8, 40), remarks: 'KYC and income documents verified.' })
    if (approve) {
      const sanctioned = rand() < 0.8 ? amount : Math.round((amount * 0.8) / 25000) * 25000
      steps.push(
        { action: 'APPROVE', by: credit, after: between(12, 72), sanctionedAmount: sanctioned, interestRate: Math.round(between(10.5, 15.5) * 4) / 4, remarks: 'Profile within policy; repayment capacity adequate.' },
        { action: 'MARK_READY_FOR_DISBURSEMENT', by: credit, after: between(2, 10) },
      )
    } else {
      steps.push({ action: 'REJECT', by: credit, after: between(12, 60), remarks: pick(REJECT_REASONS) })
    }

    scenarios.push({ customer: key, daysAgo, amount, tenureMonths: pick([12, 24, 36, 48, 60]), purpose: pick(PURPOSES), docs, steps })
  }
  return { customers, scenarios }
}

const HISTORY = buildHistory(HISTORY_SIZE)
const ALL_CUSTOMERS = [...CUSTOMERS, ...HISTORY.customers]
const ALL_SCENARIOS = [...SCENARIOS, ...HISTORY.scenarios]

const FILE_NAMES: Record<DocumentType, string> = {
  PAN_CARD: 'pan-card.pdf',
  AADHAAR_CARD: 'aadhaar.pdf',
  INCOME_PROOF: 'salary-slips.pdf',
  BANK_STATEMENT: 'bank-statement.pdf',
  PHOTO: 'photo.jpg',
  OTHER: 'supporting-document.pdf',
}

export function buildSeed(now: Date): DbState {
  const nowMs = now.getTime()
  const iso = (ms: number) => new Date(ms).toISOString()
  let idCounter = 0
  const nextId = (prefix: string) => `${prefix}-${String(++idCounter).padStart(4, '0')}`

  const users: UserRecord[] = STAFF.map((s) => ({ ...s, isActive: s.isActive ?? true, createdAt: iso(nowMs - 120 * DAY) }))

  const customerIds = new Map<string, string>()
  for (const c of ALL_CUSTOMERS) {
    const id = `u-cust-${c.key}`
    customerIds.set(c.key, id)
    users.push({
      id,
      name: c.name,
      email: c.email,
      phone: c.phone,
      role: 'CUSTOMER',
      isActive: true,
      password: 'Customer@123',
      createdAt: iso(nowMs - (c.key.startsWith('hist') ? 380 : 60) * DAY),
    })
  }

  const applications: ApplicationRecord[] = []
  const documents: DocumentRecord[] = []
  const history: HistoryRecord[] = []
  let seq = 100

  // Oldest first, so application numbers increase with time
  const ordered = [...ALL_SCENARIOS].sort((a, b) => b.daysAgo - a.daysAgo)

  for (const scenario of ordered) {
    const customer = ALL_CUSTOMERS.find((c) => c.key === scenario.customer)!
    const customerId = customerIds.get(customer.key)!
    const createdMs = nowMs - scenario.daysAgo * DAY
    const appId = nextId('app')

    const applicant: Applicant = {
      fullName: customer.name,
      dateOfBirth: customer.dob,
      pan: customer.pan,
      phone: customer.phone,
      email: customer.email,
      address: {
        line1: `${(seq % 90) + 10}, ${['MG Road', 'Station Road', 'Park Street', 'Civil Lines', 'Ring Road'][seq % 5]}`,
        line2: null,
        city: customer.city,
        state: customer.state,
        pincode: customer.pincode,
      },
      employmentType: customer.employmentType,
      employerName: customer.employerName ?? null,
      monthlyIncome: customer.monthlyIncome,
    }

    const app: ApplicationRecord = {
      id: appId,
      applicationNo: `VC-${new Date(createdMs).getFullYear()}-${String(++seq).padStart(6, '0')}`,
      customerId,
      status: 'SUBMITTED',
      version: 1,
      applicant,
      loan: { amount: scenario.amount, tenureMonths: scenario.tenureMonths, purpose: scenario.purpose },
      requestedDocuments: [],
      documentsRequestedAt: null,
      creditCheck: null,
      decision: null,
      assignedOpsId: null,
      assignedCreditId: null,
      createdAt: iso(createdMs),
      updatedAt: iso(createdMs),
    }

    history.push({
      id: nextId('h'),
      applicationId: appId,
      action: 'SUBMIT',
      fromStatus: null,
      toStatus: 'SUBMITTED',
      actorId: customerId,
      remarks: null,
      createdAt: iso(createdMs),
    })

    // Replay workflow steps
    let cursor = createdMs
    const stepTimes: number[] = []
    for (const step of scenario.steps) {
      cursor += step.after * HOUR
      stepTimes.push(cursor)
      const transition = getTransition(step.action)
      if (transition.from !== app.status) {
        throw new Error(`Seed error: ${step.action} not allowed from ${app.status}`)
      }
      const actorId = step.by === 'customer' ? customerId : step.by

      switch (step.action) {
        case 'START_OPS_REVIEW':
          app.assignedOpsId = actorId
          break
        case 'REQUEST_DOCUMENTS':
          app.requestedDocuments = step.requestedDocuments ?? []
          app.documentsRequestedAt = iso(cursor)
          break
        case 'RESUBMIT_DOCUMENTS':
          app.requestedDocuments = []
          break
        case 'FORWARD_TO_CREDIT':
          app.creditCheck = { score: mockBureauScore(customer.pan), source: 'MOCK_BUREAU', fetchedAt: iso(cursor) }
          break
        case 'APPROVE':
        case 'REJECT':
          app.assignedCreditId = actorId
          app.decision = {
            outcome: step.action === 'APPROVE' ? 'APPROVED' : 'REJECTED',
            sanctionedAmount: step.sanctionedAmount ?? null,
            interestRate: step.interestRate ?? null,
            remarks: step.remarks ?? '',
            decidedById: actorId,
            decidedAt: iso(cursor),
          }
          break
        default:
          break
      }

      history.push({
        id: nextId('h'),
        applicationId: appId,
        action: step.action,
        fromStatus: app.status,
        toStatus: transition.to,
        actorId,
        remarks: step.remarks ?? null,
        createdAt: iso(cursor),
      })
      app.status = transition.to
      app.version += 1
      app.updatedAt = iso(cursor)
    }

    // Documents: initial uploads shortly after submission; follow-ups after the request step
    const reviewStart = stepTimes[0] ?? createdMs
    for (const doc of scenario.docs) {
      const uploadedMs =
        doc.afterStep !== undefined ? (stepTimes[doc.afterStep] ?? createdMs) + 20 * HOUR : createdMs + 10 * 60 * 1000
      const reviewed = doc.status !== 'UPLOADED'
      const reviewedMs = Math.max(uploadedMs, reviewStart) + 2 * HOUR
      documents.push({
        id: nextId('doc'),
        applicationId: appId,
        docType: doc.type,
        fileName: FILE_NAMES[doc.type],
        mimeType: doc.type === 'PHOTO' ? 'image/jpeg' : 'application/pdf',
        sizeBytes: 120_000 + ((idCounter * 7919) % 900_000),
        status: doc.status,
        remarks: doc.remarks ?? null,
        uploadedAt: iso(uploadedMs),
        verifiedById: reviewed ? app.assignedOpsId : null,
        verifiedAt: reviewed ? iso(Math.min(reviewedMs, nowMs)) : null,
      })
    }

    applications.push(app)
  }

  return { users, applications, documents, history, applicationSeq: seq }
}
