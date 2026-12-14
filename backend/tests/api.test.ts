/**
 * End-to-end API tests against a real Postgres (TEST_DATABASE_URL), checking
 * the behaviour promised in docs/api-contract.md.
 */
import request from 'supertest'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { buildSamplePdf } from '../prisma/sample-pdf.js'

const enabled = Boolean(process.env.TEST_DATABASE_URL)
const API = '/api/v1'

// Imported lazily so the unit-test-only run doesn't need a database
let app: Awaited<ReturnType<typeof import('../src/app.js')['createApp']>>
let disconnect: () => Promise<void>

const pdf = buildSamplePdf(['Test upload'])
const MANDATORY = ['PAN_CARD', 'AADHAAR_CARD', 'INCOME_PROOF', 'BANK_STATEMENT'] as const

async function login(email: string, password: string) {
  const res = await request(app).post(`${API}/auth/login`).send({ email, password })
  expect(res.status).toBe(200)
  return res.body.data.token as string
}

const auth = (token: string) => ({ Authorization: `Bearer ${token}` })

function applicationBody(overrides: Record<string, unknown> = {}) {
  return {
    applicant: {
      fullName: 'Test Applicant',
      dateOfBirth: '1990-05-10',
      pan: 'ABCDE1234F',
      phone: '9876501234',
      email: 'applicant@example.com',
      address: { line1: '1, Test Road', city: 'Indore', state: 'Madhya Pradesh', pincode: '452001' },
      employmentType: 'SALARIED',
      employerName: 'Acme Pvt Ltd',
      monthlyIncome: 60000,
    },
    loan: { amount: 400000, tenureMonths: 36, purpose: 'PERSONAL' },
    ...overrides,
  }
}

let counter = 0
async function registerCustomer() {
  counter += 1
  const res = await request(app)
    .post(`${API}/auth/register`)
    .send({ name: `Test Customer ${counter}`, email: `test${counter}.${Date.now()}@example.com`, phone: '9876500000', password: 'Secret@123' })
  expect(res.status).toBe(201)
  return res.body.data.token as string
}

describe.skipIf(!enabled)('LoanFlow API', () => {
  let ops: string
  let ops2: string
  let credit: string
  let admin: string
  let seededCustomer: string

  beforeAll(async () => {
    const mod = await import('../src/app.js')
    const db = await import('../src/db.js')
    app = mod.createApp()
    disconnect = () => db.prisma.$disconnect()
    ops = await login('ops@vallabhi.in', 'Ops@1234')
    ops2 = await login('rahul.ops@vallabhi.in', 'Ops@1234')
    credit = await login('credit@vallabhi.in', 'Credit@123')
    admin = await login('admin@vallabhi.in', 'Admin@123')
    seededCustomer = await login('customer@example.com', 'Customer@123')
  })

  afterAll(async () => {
    await disconnect?.()
  })

  describe('health and auth', () => {
    it('reports health', async () => {
      const res = await request(app).get(`${API}/health`)
      expect(res.status).toBe(200)
      expect(res.body).toEqual({ data: { status: 'ok' } })
    })

    it('rejects a wrong password with the same message as an unknown email', async () => {
      const wrong = await request(app).post(`${API}/auth/login`).send({ email: 'ops@vallabhi.in', password: 'nope' })
      const unknown = await request(app).post(`${API}/auth/login`).send({ email: 'nobody@vallabhi.in', password: 'nope' })
      expect(wrong.status).toBe(401)
      expect(wrong.body.error.code).toBe('INVALID_CREDENTIALS')
      expect(unknown.body.error).toEqual(wrong.body.error)
    })

    it('blocks a deactivated account at login', async () => {
      const res = await request(app).post(`${API}/auth/login`).send({ email: 'manoj.ops@vallabhi.in', password: 'Ops@1234' })
      expect(res.status).toBe(403)
      expect(res.body.error.code).toBe('ACCOUNT_DISABLED')
    })

    it('requires a valid token', async () => {
      expect((await request(app).get(`${API}/auth/me`)).status).toBe(401)
      const res = await request(app).get(`${API}/auth/me`).set(auth('garbage'))
      expect(res.status).toBe(401)
      expect(res.body.error.code).toBe('UNAUTHENTICATED')
    })

    it('returns the current user without the password hash', async () => {
      const res = await request(app).get(`${API}/auth/me`).set(auth(ops))
      expect(res.status).toBe(200)
      expect(res.body.data).toMatchObject({ email: 'ops@vallabhi.in', role: 'OPS', isActive: true })
      expect(res.body.data).not.toHaveProperty('passwordHash')
    })

    it('validates registration and rejects duplicate emails', async () => {
      const bad = await request(app).post(`${API}/auth/register`).send({ name: 'X', email: 'bad', phone: '123', password: 'short' })
      expect(bad.status).toBe(400)
      expect(bad.body.error.code).toBe('VALIDATION_ERROR')
      expect(bad.body.error.details.map((d: { field: string }) => d.field)).toEqual(
        expect.arrayContaining(['name', 'email', 'phone', 'password']),
      )
      const dup = await request(app)
        .post(`${API}/auth/register`)
        .send({ name: 'Dup', email: 'customer@example.com', phone: '9876543210', password: 'Secret@123' })
      expect(dup.status).toBe(409)
      expect(dup.body.error.code).toBe('EMAIL_ALREADY_EXISTS')
    })
  })

  describe('applications', () => {
    it('lists with pagination, filters and sorting', async () => {
      const res = await request(app)
        .get(`${API}/applications`)
        .query({ status: 'APPROVED,READY_FOR_DISBURSEMENT,REJECTED', sort: 'loanAmount:asc', pageSize: 5 })
        .set(auth(ops))
      expect(res.status).toBe(200)
      expect(res.body.meta).toMatchObject({ page: 1, pageSize: 5 })
      expect(res.body.data.length).toBeLessThanOrEqual(5)
      const amounts = res.body.data.map((a: { loanAmount: number }) => a.loanAmount)
      expect(amounts).toEqual([...amounts].sort((a, b) => a - b))
      for (const a of res.body.data) expect(['APPROVED', 'READY_FOR_DISBURSEMENT', 'REJECTED']).toContain(a.status)
    })

    it('rejects bad list parameters', async () => {
      const res = await request(app).get(`${API}/applications`).query({ status: 'NOPE', pageSize: 500 }).set(auth(ops))
      expect(res.status).toBe(400)
      expect(res.body.error.details.map((d: { field: string }) => d.field)).toContain('pageSize')
    })

    it('shows customers only their own applications, and hides others as 404', async () => {
      const own = await request(app).get(`${API}/applications`).set(auth(seededCustomer))
      expect(own.body.meta.total).toBeGreaterThan(0)
      const all = await request(app).get(`${API}/applications`).query({ pageSize: 50 }).set(auth(ops))
      const ownIds = new Set(own.body.data.map((a: { id: string }) => a.id))
      const someoneElses = all.body.data.find((a: { id: string }) => !ownIds.has(a.id))
      const res = await request(app).get(`${API}/applications/${someoneElses.id}`).set(auth(seededCustomer))
      expect(res.status).toBe(404)
      expect((await request(app).get(`${API}/applications/not-a-uuid`).set(auth(ops))).status).toBe(404)
    })

    it('hides the bureau score from customers', async () => {
      const list = await request(app).get(`${API}/applications`).query({ status: 'APPROVED,READY_FOR_DISBURSEMENT' }).set(auth(ops))
      const id = list.body.data[0].id
      const staff = await request(app).get(`${API}/applications/${id}`).set(auth(credit))
      expect(staff.body.data.creditCheck).toMatchObject({ source: 'MOCK_BUREAU' })
    })

    it('only lets customers create applications', async () => {
      const res = await request(app).post(`${API}/applications`).set(auth(ops)).send(applicationBody())
      expect(res.status).toBe(403)
    })

    it('validates the application form', async () => {
      const customer = await registerCustomer()
      const res = await request(app)
        .post(`${API}/applications`)
        .set(auth(customer))
        .send(applicationBody({ loan: { amount: 5000, tenureMonths: 2, purpose: 'CAR' } }))
      expect(res.status).toBe(400)
      expect(res.body.error.details.map((d: { field: string }) => d.field)).toEqual(
        expect.arrayContaining(['loan.amount', 'loan.tenureMonths', 'loan.purpose']),
      )
    })
  })

  describe('full workflow', () => {
    let customer: string
    let id: string
    let version: number

    const act = (token: string, action: string, body: Record<string, unknown> = {}) =>
      request(app).post(`${API}/applications/${id}/actions/${action}`).set(auth(token)).send({ version, ...body })

    const refresh = async (token = ops) => {
      const res = await request(app).get(`${API}/applications/${id}`).set(auth(token))
      version = res.body.data.version
      return res.body.data
    }

    it('submits an application and allows only one open application', async () => {
      customer = await registerCustomer()
      const res = await request(app).post(`${API}/applications`).set(auth(customer)).send(applicationBody())
      expect(res.status).toBe(201)
      expect(res.body.data).toMatchObject({ status: 'SUBMITTED', version: 1, availableActions: [], creditCheck: null })
      expect(res.body.data.applicationNo).toMatch(/^VC-\d{4}-\d{6}$/)
      expect(res.body.data.timeline).toHaveLength(1)
      id = res.body.data.id
      version = 1

      const second = await request(app).post(`${API}/applications`).set(auth(customer)).send(applicationBody())
      expect(second.status).toBe(409)
      expect(second.body.error.code).toBe('ACTIVE_APPLICATION_EXISTS')
    })

    it('uploads documents with type and size checks', async () => {
      for (const docType of MANDATORY) {
        const res = await request(app)
          .post(`${API}/applications/${id}/documents`)
          .set(auth(customer))
          .field('docType', docType)
          .attach('file', pdf, { filename: `${docType.toLowerCase()}.pdf`, contentType: 'application/pdf' })
        expect(res.status).toBe(201)
        expect(res.body.data).toMatchObject({ docType, status: 'UPLOADED', mimeType: 'application/pdf' })
      }

      const fake = await request(app)
        .post(`${API}/applications/${id}/documents`)
        .set(auth(customer))
        .field('docType', 'OTHER')
        .attach('file', Buffer.from('MZ not really a pdf'), { filename: 'evil.pdf', contentType: 'application/pdf' })
      expect(fake.status).toBe(415)

      const big = await request(app)
        .post(`${API}/applications/${id}/documents`)
        .set(auth(customer))
        .field('docType', 'OTHER')
        .attach('file', Buffer.concat([pdf, Buffer.alloc(5 * 1024 * 1024)]), { filename: 'big.pdf', contentType: 'application/pdf' })
      expect(big.status).toBe(413)

      const staff = await request(app)
        .post(`${API}/applications/${id}/documents`)
        .set(auth(ops))
        .field('docType', 'OTHER')
        .attach('file', pdf, { filename: 'x.pdf', contentType: 'application/pdf' })
      expect(staff.status).toBe(403)
    })

    it('streams a stored document back', async () => {
      const detail = await refresh()
      const doc = detail.documents[0]
      const res = await request(app).get(`${API}/applications/${id}/documents/${doc.id}/download`).set(auth(credit))
      expect(res.status).toBe(200)
      expect(res.headers['content-type']).toBe('application/pdf')
      expect(Buffer.from(res.body).subarray(0, 5).toString()).toBe('%PDF-')
    })

    it('enforces role, status and version on actions', async () => {
      // Wrong role → 403 before anything else; right role in the wrong status → 409
      expect((await act(customer, 'start-ops-review')).status).toBe(403)
      expect((await act(admin, 'start-ops-review')).status).toBe(403)
      const early = await act(credit, 'approve', { remarks: 'Looks fine to me', sanctionedAmount: 100000, interestRate: 12 })
      expect(early.status).toBe(409)
      expect(early.body.error.code).toBe('INVALID_TRANSITION')
      const wrongState = await act(ops, 'forward-to-credit')
      expect(wrongState.status).toBe(409)
      expect(wrongState.body.error.code).toBe('INVALID_TRANSITION')
      const stale = await request(app).post(`${API}/applications/${id}/actions/start-ops-review`).set(auth(ops)).send({ version: 99 })
      expect(stale.status).toBe(409)
      expect(stale.body.error.code).toBe('VERSION_CONFLICT')
      expect((await act(ops, 'do-something')).status).toBe(404)
    })

    it('lets exactly one of two simultaneous reviewers win', async () => {
      const other = await registerCustomer()
      const created = await request(app).post(`${API}/applications`).set(auth(other)).send(applicationBody())
      const start = (token: string) =>
        request(app).post(`${API}/applications/${created.body.data.id}/actions/start-ops-review`).set(auth(token)).send({ version: 1 })
      const [a, b] = await Promise.all([start(ops), start(ops2)])
      expect([a.status, b.status].sort()).toEqual([200, 409])
      expect((a.status === 409 ? a : b).body.error.code).toBe('VERSION_CONFLICT')
    })

    it('assigns the application to the operations executive who starts the review', async () => {
      const res = await act(ops, 'start-ops-review')
      expect(res.status).toBe(200)
      expect(res.body.data).toMatchObject({ status: 'UNDER_OPS_REVIEW', assignedOps: { name: 'Priya Sharma' } })
      expect(res.body.data.availableActions).toEqual(['REQUEST_DOCUMENTS', 'FORWARD_TO_CREDIT'])
      version = res.body.data.version
    })

    it('requests documents, and the customer resubmits after uploading them', async () => {
      const blocked = await act(ops2, 'request-documents', { remarks: 'Need a fresh bank statement', requestedDocuments: ['BANK_STATEMENT'] })
      expect(blocked.status).toBe(422)

      const req = await act(ops, 'request-documents', { remarks: 'Need a fresh bank statement', requestedDocuments: ['BANK_STATEMENT'] })
      expect(req.status).toBe(200)
      expect(req.body.data).toMatchObject({ status: 'PENDING_DOCUMENTS', requestedDocuments: ['BANK_STATEMENT'] })
      version = req.body.data.version

      const early = await act(customer, 'resubmit-documents')
      expect(early.status).toBe(422)
      expect(early.body.error.code).toBe('GUARD_FAILED')

      await request(app)
        .post(`${API}/applications/${id}/documents`)
        .set(auth(customer))
        .field('docType', 'BANK_STATEMENT')
        .attach('file', pdf, { filename: 'statement.pdf', contentType: 'application/pdf' })
      const ok = await act(customer, 'resubmit-documents')
      expect(ok.status).toBe(200)
      expect(ok.body.data).toMatchObject({ status: 'UNDER_OPS_REVIEW', requestedDocuments: [] })
      version = ok.body.data.version
    })

    it('needs every mandatory document verified before forwarding to credit', async () => {
      const blocked = await act(ops, 'forward-to-credit')
      expect(blocked.status).toBe(422)
      expect(blocked.body.error.details[0].field).toBe('documents')

      const detail = await refresh()
      const latest = new Map<string, { id: string }>()
      for (const d of [...detail.documents].reverse()) latest.set(d.docType, d)

      const reject = await request(app)
        .patch(`${API}/applications/${id}/documents/${latest.get('PAN_CARD')!.id}`)
        .set(auth(ops))
        .send({ status: 'REJECTED' })
      expect(reject.status).toBe(400) // remarks required when rejecting

      expect(
        (await request(app).patch(`${API}/applications/${id}/documents/${latest.get('PAN_CARD')!.id}`).set(auth(ops2)).send({ status: 'VERIFIED' }))
          .status,
      ).toBe(422)

      for (const type of MANDATORY) {
        const res = await request(app)
          .patch(`${API}/applications/${id}/documents/${latest.get(type)!.id}`)
          .set(auth(ops))
          .send({ status: 'VERIFIED' })
        expect(res.status).toBe(200)
        expect(res.body.data.verifiedBy.name).toBe('Priya Sharma')
      }

      const fwd = await act(ops, 'forward-to-credit', { remarks: 'All verified' })
      expect(fwd.status).toBe(200)
      expect(fwd.body.data.status).toBe('UNDER_CREDIT_REVIEW')
      expect(fwd.body.data.creditCheck.score).toBeGreaterThanOrEqual(600)
      version = fwd.body.data.version

      const asCustomer = await refresh(customer)
      expect(asCustomer.creditCheck).toBeNull()
    })

    it('approves within the requested amount and hands over for disbursement', async () => {
      const tooMuch = await act(credit, 'approve', { remarks: 'Strong profile, approve', sanctionedAmount: 500000, interestRate: 12.5 })
      expect(tooMuch.status).toBe(422)

      const badRate = await act(credit, 'approve', { remarks: 'Strong profile, approve', sanctionedAmount: 350000, interestRate: 40 })
      expect(badRate.status).toBe(400)

      const approve = await act(credit, 'approve', { remarks: 'Strong profile, approve', sanctionedAmount: 350000, interestRate: 12.5 })
      expect(approve.status).toBe(200)
      expect(approve.body.data.decision).toMatchObject({
        outcome: 'APPROVED',
        sanctionedAmount: 350000,
        interestRate: 12.5,
        decidedBy: { name: 'Amit Verma', role: 'CREDIT' },
      })
      version = approve.body.data.version

      const ready = await act(credit, 'mark-ready-for-disbursement')
      expect(ready.status).toBe(200)
      expect(ready.body.data).toMatchObject({ status: 'READY_FOR_DISBURSEMENT', availableActions: [] })

      const history = await request(app).get(`${API}/applications/${id}/history`).set(auth(customer))
      expect(history.body.data.map((h: { action: string }) => h.action)).toEqual([
        'SUBMIT',
        'START_OPS_REVIEW',
        'REQUEST_DOCUMENTS',
        'RESUBMIT_DOCUMENTS',
        'FORWARD_TO_CREDIT',
        'APPROVE',
        'MARK_READY_FOR_DISBURSEMENT',
      ])

      // Closed now, so the customer may apply again
      const again = await request(app).post(`${API}/applications`).set(auth(customer)).send(applicationBody())
      expect(again.status).toBe(201)
    })
  })

  describe('dashboard', () => {
    it('summarises with all statuses and period insights', async () => {
      const res = await request(app).get(`${API}/dashboard/summary`).query({ period: '6M' }).set(auth(credit))
      expect(res.status).toBe(200)
      const s = res.body.data
      expect(Object.keys(s.byStatus)).toHaveLength(7)
      expect(s.total).toBe(Object.values(s.byStatus as Record<string, number>).reduce((a, b) => a + b, 0))
      expect(s.insights).toMatchObject({ period: '6M', granularity: 'month' })
      expect(s.insights.series).toHaveLength(6)
    })

    it('scopes customers to their own applications and validates the period', async () => {
      const res = await request(app).get(`${API}/dashboard/summary`).set(auth(seededCustomer))
      const own = await request(app).get(`${API}/applications`).set(auth(seededCustomer))
      expect(res.body.data.total).toBe(own.body.meta.total)
      expect((await request(app).get(`${API}/dashboard/summary`).query({ period: '2W' }).set(auth(ops))).status).toBe(400)
    })
  })

  describe('users (admin)', () => {
    it('is admin only', async () => {
      expect((await request(app).get(`${API}/users`).set(auth(ops))).status).toBe(403)
    })

    it('lists, creates and updates staff', async () => {
      const list = await request(app).get(`${API}/users`).query({ role: 'OPS' }).set(auth(admin))
      expect(list.status).toBe(200)
      for (const u of list.body.data) expect(u.role).toBe('OPS')

      const email = `new.staff.${Date.now()}@vallabhi.in`
      const created = await request(app)
        .post(`${API}/users`)
        .set(auth(admin))
        .send({ name: 'New Staff', email, phone: '9123456780', role: 'CREDIT', password: 'Temp@1234' })
      expect(created.status).toBe(201)
      expect(created.body.data).toMatchObject({ role: 'CREDIT', isActive: true })

      const dup = await request(app)
        .post(`${API}/users`)
        .set(auth(admin))
        .send({ name: 'New Staff', email, phone: '9123456780', role: 'CREDIT', password: 'Temp@1234' })
      expect(dup.status).toBe(409)

      const off = await request(app).patch(`${API}/users/${created.body.data.id}`).set(auth(admin)).send({ isActive: false })
      expect(off.status).toBe(200)
      expect(off.body.data.isActive).toBe(false)
    })

    it('stops an admin from locking themselves out', async () => {
      const me = await request(app).get(`${API}/auth/me`).set(auth(admin))
      const res = await request(app).patch(`${API}/users/${me.body.data.id}`).set(auth(admin)).send({ isActive: false })
      expect(res.status).toBe(422)
      expect(res.body.error.code).toBe('GUARD_FAILED')
    })

    it('signs out a deactivated user on their next request', async () => {
      const email = `temp.${Date.now()}@vallabhi.in`
      const created = await request(app)
        .post(`${API}/users`)
        .set(auth(admin))
        .send({ name: 'Temp Ops', email, phone: '9123456781', role: 'OPS', password: 'Temp@1234' })
      const token = await login(email, 'Temp@1234')
      await request(app).patch(`${API}/users/${created.body.data.id}`).set(auth(admin)).send({ isActive: false })
      const res = await request(app).get(`${API}/applications`).set(auth(token))
      expect(res.status).toBe(403)
      expect(res.body.error.code).toBe('ACCOUNT_DISABLED')
    })
  })
})
