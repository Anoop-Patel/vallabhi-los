# LoanFlow — API Contract (v1)

> Mini Loan Origination System for Vallabhi Capital.
> This document is the **single source of truth** between frontend and backend.
> Frontend mocks and backend responses must match it exactly. Change it here first, then in code.

---

## 1. Conventions

| Item | Rule |
|---|---|
| Base URL | `{API_URL}/api/v1` (local: `http://localhost:5000/api/v1`) |
| Format | JSON (`Content-Type: application/json`), except file upload (`multipart/form-data`) |
| Auth | `Authorization: Bearer <JWT>` on every endpoint except `/auth/register` and `/auth/login` |
| IDs | UUID strings |
| Dates | ISO 8601 in UTC, e.g. `2026-12-12T10:30:00.000Z`; date-only fields use `YYYY-MM-DD` |
| Money | Integer rupees (INR), e.g. `500000` = ₹5,00,000 |
| Field names | `camelCase` in JSON |
| Enums | `UPPER_SNAKE_CASE` strings |

### 1.1 Success response

Single resource:
```json
{ "data": { ... } }
```

List:
```json
{
  "data": [ ... ],
  "meta": { "page": 1, "pageSize": 10, "total": 42, "totalPages": 5 }
}
```

### 1.2 Error response

Every error has this shape:
```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Request validation failed",
    "details": [
      { "field": "loan.amount", "message": "Must be between 10000 and 5000000" }
    ]
  }
}
```
`details` is optional and appears mainly on validation errors.

### 1.3 Error codes

| HTTP | `code` | When |
|---|---|---|
| 400 | `VALIDATION_ERROR` | Body/query fails validation |
| 401 | `UNAUTHENTICATED` | Missing, invalid or expired token |
| 401 | `INVALID_CREDENTIALS` | Wrong email/password at login |
| 403 | `FORBIDDEN` | Role is not allowed to call this endpoint / perform this action |
| 403 | `ACCOUNT_DISABLED` | User is deactivated |
| 404 | `NOT_FOUND` | Resource does not exist **or the caller is not allowed to see it** (never leak existence) |
| 409 | `EMAIL_ALREADY_EXISTS` | Register / create user with a used email |
| 409 | `ACTIVE_APPLICATION_EXISTS` | Customer already has an open application |
| 409 | `INVALID_TRANSITION` | Action not allowed from the application's current status |
| 409 | `VERSION_CONFLICT` | Application was changed by someone else (stale `version`) |
| 413 | `FILE_TOO_LARGE` | Upload > 5 MB |
| 415 | `UNSUPPORTED_FILE_TYPE` | Upload not PDF / JPG / PNG |
| 422 | `GUARD_FAILED` | Transition is valid but a business rule blocks it (e.g. documents not verified) |
| 429 | `TOO_MANY_REQUESTS` | Rate limit (login) |
| 500 | `INTERNAL_ERROR` | Unexpected server error (no stack trace in response) |

### 1.4 Pagination, sorting, filtering (list endpoints)

| Query | Default | Notes |
|---|---|---|
| `page` | `1` | ≥ 1 |
| `pageSize` | `10` | 1–50 |
| `sort` | `createdAt:desc` | `field:asc\|desc`; allowed fields listed per endpoint |

---

## 2. Enums

### 2.1 Role
```
CUSTOMER | OPS | CREDIT | ADMIN
```
| Role | Display name |
|---|---|
| `CUSTOMER` | Customer |
| `OPS` | Operations Executive |
| `CREDIT` | Credit Manager |
| `ADMIN` | Admin |

### 2.2 ApplicationStatus
| Value | Display label | Terminal? |
|---|---|---|
| `SUBMITTED` | Application Submitted | no |
| `UNDER_OPS_REVIEW` | Under Operations Review | no |
| `PENDING_DOCUMENTS` | Pending Documents | no |
| `UNDER_CREDIT_REVIEW` | Under Credit Review | no |
| `APPROVED` | Approved | no |
| `REJECTED` | Rejected | **yes** |
| `READY_FOR_DISBURSEMENT` | Ready for Disbursement | **yes** (handed over) |

"Open" application = any non-terminal status.

### 2.3 WorkflowAction
```
START_OPS_REVIEW | REQUEST_DOCUMENTS | RESUBMIT_DOCUMENTS | FORWARD_TO_CREDIT |
APPROVE | REJECT | MARK_READY_FOR_DISBURSEMENT
```

### 2.4 DocumentType
| Value | Label | Mandatory |
|---|---|---|
| `PAN_CARD` | PAN Card | yes |
| `AADHAAR_CARD` | Aadhaar Card | yes |
| `INCOME_PROOF` | Salary Slip / ITR | yes |
| `BANK_STATEMENT` | Bank Statement (6 months) | yes |
| `PHOTO` | Passport Photo | no |
| `OTHER` | Other | no |

### 2.5 DocumentStatus
```
UPLOADED | VERIFIED | REJECTED
```

### 2.6 EmploymentType
```
SALARIED | SELF_EMPLOYED
```

### 2.7 LoanPurpose
```
PERSONAL | EDUCATION | MEDICAL | HOME_RENOVATION | BUSINESS | OTHER
```

---

## 3. Workflow (state machine)

The client **never sends a target status**. It sends an **action**; the server looks up the
transition, checks role, ownership, guards and version, then moves the application.

```
SUBMITTED ──START_OPS_REVIEW──► UNDER_OPS_REVIEW
UNDER_OPS_REVIEW ──REQUEST_DOCUMENTS──► PENDING_DOCUMENTS
PENDING_DOCUMENTS ──RESUBMIT_DOCUMENTS──► UNDER_OPS_REVIEW
UNDER_OPS_REVIEW ──FORWARD_TO_CREDIT──► UNDER_CREDIT_REVIEW
UNDER_CREDIT_REVIEW ──APPROVE──► APPROVED
UNDER_CREDIT_REVIEW ──REJECT──► REJECTED
APPROVED ──MARK_READY_FOR_DISBURSEMENT──► READY_FOR_DISBURSEMENT
```

### 3.1 Transition table

| Action | From | To | Allowed role | Required body fields | Guards (→ `422 GUARD_FAILED`) | Side effects |
|---|---|---|---|---|---|---|
| `START_OPS_REVIEW` | `SUBMITTED` | `UNDER_OPS_REVIEW` | OPS | — | — | `assignedOps` = caller |
| `REQUEST_DOCUMENTS` | `UNDER_OPS_REVIEW` | `PENDING_DOCUMENTS` | OPS | `remarks`, `requestedDocuments[]` (≥ 1 DocumentType) | caller is `assignedOps` | stores requested list |
| `RESUBMIT_DOCUMENTS` | `PENDING_DOCUMENTS` | `UNDER_OPS_REVIEW` | CUSTOMER (owner) | — (`remarks` optional) | every requested type has a document uploaded **after** the request | clears requested list |
| `FORWARD_TO_CREDIT` | `UNDER_OPS_REVIEW` | `UNDER_CREDIT_REVIEW` | OPS | `remarks` optional | caller is `assignedOps`; all **mandatory** types have a `VERIFIED` document | runs mock bureau check → `creditCheck` |
| `APPROVE` | `UNDER_CREDIT_REVIEW` | `APPROVED` | CREDIT | `remarks`, `sanctionedAmount`, `interestRate` | `sanctionedAmount` ≤ requested amount | `assignedCredit` = caller; stores `decision` |
| `REJECT` | `UNDER_CREDIT_REVIEW` | `REJECTED` | CREDIT | `remarks` (rejection reason, ≥ 10 chars) | — | `assignedCredit` = caller; stores `decision` |
| `MARK_READY_FOR_DISBURSEMENT` | `APPROVED` | `READY_FOR_DISBURSEMENT` | CREDIT | — | — | — |

**ADMIN** can view everything but performs **no** workflow actions (separation of duties).

### 3.2 Order of checks (for every action)
1. Authenticated? → else `401`
2. Can the caller see this application? (customer: own only) → else `404`
3. Is the role allowed for this action? → else `403 FORBIDDEN`
4. Is `from` status equal to current status? → else `409 INVALID_TRANSITION`
5. Does `version` match? → else `409 VERSION_CONFLICT`
6. Body valid? → else `400 VALIDATION_ERROR`
7. Guards pass? → else `422 GUARD_FAILED`
8. Update status + `version + 1` + insert history row **in one DB transaction**

### 3.3 Document rules
- Customer may upload when status is `SUBMITTED`, `UNDER_OPS_REVIEW` or `PENDING_DOCUMENTS`. Otherwise `409 INVALID_TRANSITION`.
- OPS may verify/reject a document only while status is `UNDER_OPS_REVIEW` and they are the `assignedOps`.
- A rejected document stays in history; the customer uploads a new one of the same type.

---

## 4. Shared object shapes

### 4.1 User
```json
{
  "id": "6f1c...",
  "name": "Ravi Kumar",
  "email": "ravi@example.com",
  "phone": "9876543210",
  "role": "CUSTOMER",
  "isActive": true,
  "createdAt": "2026-12-01T09:00:00.000Z"
}
```

### 4.2 UserRef (embedded in other objects)
```json
{ "id": "a12b...", "name": "Priya Sharma", "role": "OPS" }
```

### 4.3 ApplicationSummary (list item)
```json
{
  "id": "c0a8...",
  "applicationNo": "VC-2026-000123",
  "applicantName": "Ravi Kumar",
  "loanAmount": 500000,
  "tenureMonths": 36,
  "purpose": "PERSONAL",
  "status": "UNDER_OPS_REVIEW",
  "assignedOps": { "id": "a12b...", "name": "Priya Sharma", "role": "OPS" },
  "assignedCredit": null,
  "createdAt": "2026-12-10T08:15:00.000Z",
  "updatedAt": "2026-12-11T11:40:00.000Z"
}
```

### 4.4 ApplicationDetail
```json
{
  "id": "c0a8...",
  "applicationNo": "VC-2026-000123",
  "status": "PENDING_DOCUMENTS",
  "version": 3,

  "applicant": {
    "fullName": "Ravi Kumar",
    "dateOfBirth": "1992-04-18",
    "pan": "ABCDE1234F",
    "phone": "9876543210",
    "email": "ravi@example.com",
    "address": {
      "line1": "12, MG Road",
      "line2": "Near City Mall",
      "city": "Indore",
      "state": "Madhya Pradesh",
      "pincode": "452001"
    },
    "employmentType": "SALARIED",
    "employerName": "Acme Pvt Ltd",
    "monthlyIncome": 75000
  },

  "loan": {
    "amount": 500000,
    "tenureMonths": 36,
    "purpose": "PERSONAL"
  },

  "requestedDocuments": ["BANK_STATEMENT"],

  "documents": [
    {
      "id": "d001...",
      "docType": "PAN_CARD",
      "fileName": "pan.pdf",
      "mimeType": "application/pdf",
      "sizeBytes": 182044,
      "status": "VERIFIED",
      "remarks": null,
      "uploadedAt": "2026-12-10T08:20:00.000Z",
      "verifiedBy": { "id": "a12b...", "name": "Priya Sharma", "role": "OPS" },
      "verifiedAt": "2026-12-11T10:00:00.000Z"
    }
  ],

  "creditCheck": null,

  "decision": null,

  "assignedOps": { "id": "a12b...", "name": "Priya Sharma", "role": "OPS" },
  "assignedCredit": null,

  "availableActions": ["RESUBMIT_DOCUMENTS"],
  "permissions": {
    "canUploadDocuments": true,
    "canReviewDocuments": false
  },

  "timeline": [
    {
      "id": "h001...",
      "action": "SUBMIT",
      "fromStatus": null,
      "toStatus": "SUBMITTED",
      "actor": { "id": "6f1c...", "name": "Ravi Kumar", "role": "CUSTOMER" },
      "remarks": null,
      "createdAt": "2026-12-10T08:15:00.000Z"
    },
    {
      "id": "h002...",
      "action": "START_OPS_REVIEW",
      "fromStatus": "SUBMITTED",
      "toStatus": "UNDER_OPS_REVIEW",
      "actor": { "id": "a12b...", "name": "Priya Sharma", "role": "OPS" },
      "remarks": null,
      "createdAt": "2026-12-11T09:30:00.000Z"
    },
    {
      "id": "h003...",
      "action": "REQUEST_DOCUMENTS",
      "fromStatus": "UNDER_OPS_REVIEW",
      "toStatus": "PENDING_DOCUMENTS",
      "actor": { "id": "a12b...", "name": "Priya Sharma", "role": "OPS" },
      "remarks": "Bank statement is older than 6 months",
      "createdAt": "2026-12-11T11:40:00.000Z"
    }
  ],

  "createdAt": "2026-12-10T08:15:00.000Z",
  "updatedAt": "2026-12-11T11:40:00.000Z"
}
```

Notes:
- `availableActions` is computed **by the server** for the current user (role + ownership + status + assignment). The frontend renders buttons from this list only, and must not hard-code its own rules.
- `permissions` follows the same idea for documents (rules in §3.3): `canUploadDocuments` (owner customer, upload-allowed status) and `canReviewDocuments` (assigned OPS, `UNDER_OPS_REVIEW`). An OPS user who is not yet assigned gets `START_OPS_REVIEW` only on `SUBMITTED`; on `UNDER_OPS_REVIEW` only the assigned OPS gets actions.
- `timeline[].action` also allows `SUBMIT` for the creation entry.
- `creditCheck` once filled:
  ```json
  { "score": 742, "source": "MOCK_BUREAU", "fetchedAt": "2026-12-12T07:00:00.000Z" }
  ```
- `decision` once filled:
  ```json
  {
    "outcome": "APPROVED",
    "sanctionedAmount": 450000,
    "interestRate": 13.5,
    "remarks": "Good repayment history",
    "decidedBy": { "id": "b77c...", "name": "Amit Verma", "role": "CREDIT" },
    "decidedAt": "2026-12-12T09:00:00.000Z"
  }
  ```
  For `REJECTED`, `sanctionedAmount` and `interestRate` are `null`.
- For **CUSTOMER** callers, `creditCheck` is always `null` (internal data is hidden).

### 4.5 Document
Same as one item of `documents[]` above.

---

## 5. Endpoints

### 5.1 Auth

#### `POST /auth/register` — public, creates a CUSTOMER
Request:
```json
{
  "name": "Ravi Kumar",
  "email": "ravi@example.com",
  "phone": "9876543210",
  "password": "Secret@123"
}
```
Validation: `name` 2–100 chars · `email` valid, unique · `phone` 10 digits starting 6–9 · `password` ≥ 8 chars with a letter and a number.

Response `201`:
```json
{ "data": { "token": "<jwt>", "user": { ...User } } }
```
Errors: `400`, `409 EMAIL_ALREADY_EXISTS`

#### `POST /auth/login` — public
Request:
```json
{ "email": "ravi@example.com", "password": "Secret@123" }
```
Response `200`:
```json
{ "data": { "token": "<jwt>", "user": { ...User } } }
```
Errors: `400`, `401 INVALID_CREDENTIALS`, `403 ACCOUNT_DISABLED`, `429`

JWT payload: `{ "sub": "<userId>", "role": "CUSTOMER", "iat": ..., "exp": ... }`, expiry 1 day.

#### `GET /auth/me` — any role
Response `200`: `{ "data": { ...User } }`

---

### 5.2 Applications

#### `POST /applications` — CUSTOMER
Creates an application in status `SUBMITTED` and generates `applicationNo`.

Request:
```json
{
  "applicant": {
    "fullName": "Ravi Kumar",
    "dateOfBirth": "1992-04-18",
    "pan": "ABCDE1234F",
    "phone": "9876543210",
    "email": "ravi@example.com",
    "address": {
      "line1": "12, MG Road",
      "line2": "Near City Mall",
      "city": "Indore",
      "state": "Madhya Pradesh",
      "pincode": "452001"
    },
    "employmentType": "SALARIED",
    "employerName": "Acme Pvt Ltd",
    "monthlyIncome": 75000
  },
  "loan": {
    "amount": 500000,
    "tenureMonths": 36,
    "purpose": "PERSONAL"
  }
}
```

Validation:
| Field | Rule |
|---|---|
| `applicant.fullName` | 2–100 chars |
| `applicant.dateOfBirth` | `YYYY-MM-DD`, age 21–60 on submission date |
| `applicant.pan` | `^[A-Z]{5}[0-9]{4}[A-Z]$` |
| `applicant.phone` | `^[6-9][0-9]{9}$` |
| `applicant.email` | valid email |
| `applicant.address.line1`, `city`, `state` | required, ≤ 200 chars |
| `applicant.address.line2` | optional |
| `applicant.address.pincode` | `^[1-9][0-9]{5}$` |
| `applicant.employmentType` | EmploymentType |
| `applicant.employerName` | required if `SALARIED` |
| `applicant.monthlyIncome` | integer ≥ 15000 |
| `loan.amount` | integer 10,000 – 50,00,000 |
| `loan.tenureMonths` | integer 6 – 84 |
| `loan.purpose` | LoanPurpose |

Response `201`: `{ "data": { ...ApplicationDetail } }`
Errors: `400`, `403`, `409 ACTIVE_APPLICATION_EXISTS`

#### `GET /applications` — any role
Visibility:
| Role | Sees |
|---|---|
| CUSTOMER | own applications only |
| OPS, CREDIT, ADMIN | all applications |

Query (in addition to pagination):
| Query | Example | Notes |
|---|---|---|
| `status` | `SUBMITTED,UNDER_OPS_REVIEW` | comma-separated ApplicationStatus |
| `search` | `VC-2026-0001` / `ravi` | matches `applicationNo` or applicant name |
| `assignedToMe` | `true` | OPS/CREDIT only |
| `fromDate`, `toDate` | `2026-12-01` | on `createdAt` |
| `sort` | `createdAt:desc` | fields: `createdAt`, `updatedAt`, `loanAmount` |

Response `200`: `{ "data": [ ...ApplicationSummary ], "meta": { ... } }`

#### `GET /applications/:id` — any role (with visibility rule)
Response `200`: `{ "data": { ...ApplicationDetail } }`
Errors: `404` (also when a customer asks for someone else's application)

#### `POST /applications/:id/actions/:action` — role per transition table
`:action` is a WorkflowAction in kebab-case, e.g. `start-ops-review`, `request-documents`,
`resubmit-documents`, `forward-to-credit`, `approve`, `reject`, `mark-ready-for-disbursement`.

Request (all fields shown; only those required by the action are needed):
```json
{
  "version": 3,
  "remarks": "Bank statement is older than 6 months",
  "requestedDocuments": ["BANK_STATEMENT"],
  "sanctionedAmount": 450000,
  "interestRate": 13.5
}
```
| Field | Rule |
|---|---|
| `version` | **always required**; current `version` from ApplicationDetail |
| `remarks` | 10–500 chars when required, ≤ 500 when optional |
| `requestedDocuments` | non-empty array of DocumentType, no duplicates |
| `sanctionedAmount` | integer ≥ 10,000 and ≤ requested `loan.amount` |
| `interestRate` | number 8.00 – 36.00, max 2 decimals |

Response `200`: `{ "data": { ...ApplicationDetail } }` (updated, with new `version`)
Errors: `400`, `403`, `404`, `409 INVALID_TRANSITION`, `409 VERSION_CONFLICT`, `422 GUARD_FAILED`

Example `422`:
```json
{
  "error": {
    "code": "GUARD_FAILED",
    "message": "All mandatory documents must be verified before forwarding to credit",
    "details": [ { "field": "documents", "message": "Not verified: AADHAAR_CARD, BANK_STATEMENT" } ]
  }
}
```

#### `GET /applications/:id/history` — any role (with visibility rule)
Response `200`: `{ "data": [ ...timeline items, oldest first ] }`

---

### 5.3 Documents

#### `POST /applications/:id/documents` — CUSTOMER (owner)
`multipart/form-data`:
| Field | Rule |
|---|---|
| `docType` | DocumentType |
| `file` | PDF / JPG / PNG, ≤ 5 MB |

Response `201`: `{ "data": { ...Document } }` (status `UPLOADED`)
Errors: `400`, `403`, `404`, `409 INVALID_TRANSITION` (wrong status), `413`, `415`

#### `GET /applications/:id/documents` — any role (with visibility rule)
Response `200`: `{ "data": [ ...Document ] }`

#### `GET /applications/:id/documents/:docId/download` — any role (with visibility rule)
Response `200` with the file stream, or `302` redirect to a short-lived signed URL.

#### `PATCH /applications/:id/documents/:docId` — OPS (assigned)
Request:
```json
{ "status": "REJECTED", "remarks": "Image is blurred" }
```
| Field | Rule |
|---|---|
| `status` | `VERIFIED` or `REJECTED` |
| `remarks` | required when `REJECTED`, 5–300 chars |

Response `200`: `{ "data": { ...Document } }`
Errors: `400`, `403`, `404`, `409 INVALID_TRANSITION` (application not `UNDER_OPS_REVIEW`)

---

### 5.4 Dashboard

#### `GET /dashboard/summary?period=3M` — any role
Scope: CUSTOMER → own applications; others → all.
Query: `period` = `1M` | `3M` (default) | `6M` | `1Y`. Any other value → `400 VALIDATION_ERROR`.

Response `200`:
```json
{
  "data": {
    "total": 42,
    "pendingReview": 15,
    "awaitingDocuments": 6,
    "approved": 12,
    "rejected": 7,
    "readyForDisbursement": 4,
    "byStatus": {
      "SUBMITTED": 5,
      "UNDER_OPS_REVIEW": 6,
      "PENDING_DOCUMENTS": 6,
      "UNDER_CREDIT_REVIEW": 4,
      "APPROVED": 8,
      "REJECTED": 7,
      "READY_FOR_DISBURSEMENT": 4
    },
    "insights": {
      "period": "3M",
      "granularity": "week",
      "submitted":         { "current": 18,       "previous": 14 },
      "sanctionedAmount":  { "current": 8450000,  "previous": 6100000 },
      "approvalRate":      { "current": 72.7,     "previous": 66.7 },
      "avgTurnaroundDays": { "current": 3.4,      "previous": 4.1 },
      "series": [
        { "periodStart": "2026-09-12T12:00:00.000Z", "submitted": 2, "approved": 1, "rejected": 0 }
      ]
    }
  }
}
```
Definitions:
- `pendingReview` = `SUBMITTED` + `UNDER_OPS_REVIEW` + `UNDER_CREDIT_REVIEW`
- `awaitingDocuments` = `PENDING_DOCUMENTS`
- `approved` = `APPROVED` + `READY_FOR_DISBURSEMENT` (everything credit approved)
- `rejected` = `REJECTED`
- `byStatus` always contains **all 7** keys (0 if none)
- `insights` compares the selected window with the equally long window right before it (`previous`), so the UI can show trends.
  - Buckets: `1M` = 5 weekly, `3M` = 13 weekly, `6M` = 6 calendar months, `1Y` = 12 calendar months. The last bucket ends now; `series` is oldest first.
  - `submitted` counts applications by `createdAt`. `sanctionedAmount`, `approvalRate` (approvals ÷ decisions × 100, one decimal) and `avgTurnaroundDays` (submission → credit decision, one decimal) use decisions by `decidedAt`. With no decisions, rate and turnaround are `0`.
  - Backend: one `GROUP BY status` count, plus one range query over `loan_applications` for both windows (indexed on `created_at` and `decided_at`), bucketed in the service with the same code as the mock API.

---

### 5.5 Users (Admin)

#### `GET /users` — ADMIN
Query: pagination + `role`, `isActive`, `search` (name/email).
Response `200`: `{ "data": [ ...User ], "meta": { ... } }`

#### `POST /users` — ADMIN (creates staff)
Request:
```json
{
  "name": "Priya Sharma",
  "email": "priya@vallabhi.in",
  "phone": "9123456780",
  "role": "OPS",
  "password": "Temp@1234"
}
```
`role` ∈ `OPS | CREDIT | ADMIN` (customers self-register).
Response `201`: `{ "data": { ...User } }`
Errors: `400`, `403`, `409 EMAIL_ALREADY_EXISTS`

#### `PATCH /users/:id` — ADMIN
Request (any subset):
```json
{ "name": "Priya S.", "phone": "9123456780", "role": "CREDIT", "isActive": false }
```
Rules: an admin cannot deactivate or change the role of **their own** account (`422 GUARD_FAILED`).
A customer's role cannot be changed.
Response `200`: `{ "data": { ...User } }`

No hard delete: users are deactivated, so history stays intact.

---

### 5.6 Health

#### `GET /health` — public
Response `200`: `{ "data": { "status": "ok" } }` (used by Render health checks)

---

## 6. Permission matrix (summary)

| Endpoint | CUSTOMER | OPS | CREDIT | ADMIN |
|---|---|---|---|---|
| `POST /applications` | ✅ | ❌ | ❌ | ❌ |
| `GET /applications`, `/:id`, `/history` | own | all | all | all |
| Workflow actions | `RESUBMIT_DOCUMENTS` (own) | `START_OPS_REVIEW`, `REQUEST_DOCUMENTS`, `FORWARD_TO_CREDIT` | `APPROVE`, `REJECT`, `MARK_READY_FOR_DISBURSEMENT` | ❌ |
| Upload document | own | ❌ | ❌ | ❌ |
| View / download documents | own | all | all | all |
| Verify / reject document | ❌ | assigned | ❌ | ❌ |
| `GET /dashboard/summary` | own scope | all | all | all |
| `/users` | ❌ | ❌ | ❌ | ✅ |

---

## 7. Business rules & assumptions

1. One loan product (unsecured personal-style loan), one branch, INR only.
2. A customer can have **only one open application** at a time.
3. `applicationNo` format: `VC-<YYYY>-<6-digit sequence>`, unique, generated by the server.
4. Credit bureau and KYC are **mocked**; the score is generated when the application is forwarded to credit.
5. `REJECTED` is final. The customer must submit a new application.
6. `READY_FOR_DISBURSEMENT` is the hand-off point; disbursement itself is out of scope.
7. Customers cannot edit or withdraw an application after submission (kept out of scope).
8. Staff accounts are created only by an Admin.

---

## 8. Seed / demo accounts

| Role | Email | Password |
|---|---|---|
| Admin | `admin@vallabhi.in` | `Admin@123` |
| Operations | `ops@vallabhi.in` | `Ops@1234` |
| Credit | `credit@vallabhi.in` | `Credit@123` |
| Customer | `customer@example.com` | `Customer@123` |

Seed data should include at least one application in **every** status.
