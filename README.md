# LoanFlow: Mini Loan Origination System

A loan origination system for **Vallabhi Capital**, an NBFC. It covers the path from a customer's application, through operations and credit review, to hand-over for disbursement. Each role sees and does only what it is allowed to.

| | |
|---|---|
| **Live app** | https://vallabhi-los.vercel.app |
| **API** | https://vallabhi-los.onrender.com/api/v1 (health: [`/api/v1/health`](https://vallabhi-los.onrender.com/api/v1/health)) |
| **API contract** | [`docs/api-contract.md`](docs/api-contract.md) |
| **Source** | https://github.com/Anoop-Patel/vallabhi-los |

> The API runs on Render's free plan, which sleeps when idle. The first request after a quiet spell can take 30–50 seconds while it wakes up.

## The brief, point by point

| The brief asks for | Where to find it |
|---|---|
| Customer, Operations, Credit and Admin users | [Try it](#try-it): one demo login per role |
| Application with customer details, amount, tenure, documents and a unique ID | 5-step form; ID format `VC-2026-000123`, from a database sequence |
| Customers can view their status | The customer dashboard and the application page, with a progress stepper and timeline |
| The 6 workflow stages, moved only by authorised users | [Workflow and what prevents unauthorised transitions](#workflow-and-what-prevents-unauthorised-transitions) |
| Role-based access | [Permission matrix](#permission-matrix), enforced by the API on every request |
| Dashboard: total, pending review, approved, rejected, awaiting documents; filter by status | Dashboard pipeline and indicators; the applications list filters by status (also in the URL) |
| Architecture diagram | [Architecture](#architecture) |
| Database design | [Database design](#database-design) |
| Workflow explanation | [Workflow](#workflow-and-what-prevents-unauthorised-transitions) |
| Assumptions | [Assumptions](#assumptions) |
| Future scalability | [Scaling to a growing NBFC](#scaling-to-a-growing-nbfc) |
| Design decisions and challenges | [Design decisions](#design-decisions), [Challenges](#challenges) |
| Validation and error handling | One set of rules shared by the forms and the API; one error format with stable codes ([contract §1.3](docs/api-contract.md#13-error-codes)) |
| Tests | 51 backend tests (unit and end-to-end on a real database) plus frontend tests |

## Try it

Sign in with any demo account. The login page also lists them, and clicking one fills it in.

| Role | Email | Password | What to try |
|---|---|---|---|
| Customer | `customer@example.com` | `Customer@123` | Track an application waiting for documents, upload the missing file, resubmit |
| Operations | `ops@vallabhi.in` | `Ops@1234` | Start a review, verify or reject documents, request documents, forward to credit |
| Credit | `credit@vallabhi.in` | `Credit@123` | Approve with sanctioned terms or reject, mark ready for disbursement |
| Admin | `admin@vallabhi.in` | `Admin@123` | Team & access: staff list, hierarchy, permission matrix, create and deactivate users |

The demo data includes applications in every status, plus about 40 closed historical ones so the dashboard trends have something to show.

## Features

- **Workflow.** Submitted → Operations review ⇄ Pending documents → Credit review → Approved / Rejected → Ready for disbursement. The server enforces every transition, and each one is kept in an audit trail.
- **Role-based access.**
  - Customers see only their own applications.
  - Operations and credit staff see the whole pipeline.
  - Admins manage staff but perform no workflow actions, which keeps duties separate.
  - The buttons a user sees come from the server, so the UI never decides permissions itself.
- **Documents.** PDF, JPG or PNG up to 5 MB. Operations verifies or rejects each file with a reason, and all mandatory documents must be verified before the application can go to credit.
- **Credit decision.** A mock bureau score is generated, and the credit manager sets the sanctioned amount and interest rate, with an EMI preview.
- **Dashboard.**
  - Role-aware greeting and work queue.
  - Pipeline overview.
  - Indicators compared with the previous period: sanctioned amount, applications received, approval rate and average turnaround.
  - Weekly or monthly volume chart and approval mix, with a 1M / 3M / 6M / 1Y switch.
- **Applications list.** Status tabs, search, filters, sorting, column picker, pagination and CSV export. Filters live in the URL, so any view can be shared as a link.
- **Team & access.** Department cards, a staff table, a reporting hierarchy, and a read-only permission matrix.
- **Forms.** Multi-step application form, checked field by field with the same rules the server uses.
- **Layout.** Works on mobile and desktop, and every page uses the full width.

## Architecture

```mermaid
flowchart LR
    U([Browser]) -->|HTTPS| FE["Frontend<br/>React 19 + Vite<br/><i>Vercel</i>"]
    FE -->|"REST /api/v1<br/>JWT bearer"| API["API<br/>Express 5 + TypeScript<br/><i>Render</i>"]
    API -->|"Prisma (pooled)"| DB[("PostgreSQL<br/><i>Neon</i>")]

    subgraph API_INTERNALS [Inside the API]
      direction TB
      MW["authenticate → authorize<br/>(user reloaded every request)"] --> R[routes]
      R --> S["services<br/>(checks, guards, transaction)"]
      S --> D["domain<br/>state machine · Zod schemas"]
    end
    API -.- API_INTERNALS
```

### Workflow (state machine)

```mermaid
stateDiagram-v2
    [*] --> SUBMITTED: customer submits
    SUBMITTED --> UNDER_OPS_REVIEW: START_OPS_REVIEW (ops)
    UNDER_OPS_REVIEW --> PENDING_DOCUMENTS: REQUEST_DOCUMENTS (assigned ops)
    PENDING_DOCUMENTS --> UNDER_OPS_REVIEW: RESUBMIT_DOCUMENTS (customer)
    UNDER_OPS_REVIEW --> UNDER_CREDIT_REVIEW: FORWARD_TO_CREDIT (assigned ops, docs verified)
    UNDER_CREDIT_REVIEW --> APPROVED: APPROVE (credit)
    UNDER_CREDIT_REVIEW --> REJECTED: REJECT (credit)
    APPROVED --> READY_FOR_DISBURSEMENT: MARK_READY_FOR_DISBURSEMENT (credit)
    REJECTED --> [*]
    READY_FOR_DISBURSEMENT --> [*]
```

## Database design

PostgreSQL, with five tables. Schema: [`backend/prisma/schema.prisma`](backend/prisma/schema.prisma). SQL, including the hand-written constraints: [`backend/prisma/migrations`](backend/prisma/migrations).

```mermaid
erDiagram
    users ||--o{ loan_applications : "customer_id (applies)"
    users |o--o{ loan_applications : "assigned_ops_id / assigned_credit_id / decided_by_id"
    loan_applications ||--o{ documents : "application_id"
    documents ||--|| document_files : "document_id (file bytes)"
    loan_applications ||--o{ application_status_history : "application_id"
    users ||--o{ application_status_history : "actor_id"
    users |o--o{ documents : "verified_by_id"

    users {
        uuid id PK
        varchar email UK
        varchar name
        varchar phone
        enum role "CUSTOMER | OPS | CREDIT | ADMIN"
        text password_hash "bcrypt"
        bool is_active "deactivate, never delete"
    }
    loan_applications {
        uuid id PK
        varchar application_no UK "VC-YYYY-000123"
        uuid customer_id FK
        enum status
        int version "optimistic locking"
        varchar full_name "applicant snapshot"
        char pan
        int monthly_income
        int loan_amount
        int tenure_months
        enum purpose
        enum_array requested_documents
        int credit_score "mock bureau"
        enum decision_outcome
        int sanctioned_amount
        decimal interest_rate
        timestamptz decided_at
    }
    documents {
        uuid id PK
        uuid application_id FK
        enum doc_type
        varchar file_name
        varchar mime_type
        int size_bytes
        enum status "UPLOADED | VERIFIED | REJECTED"
        varchar remarks
        uuid verified_by_id FK
    }
    document_files {
        uuid document_id PK, FK
        bytea content
    }
    application_status_history {
        uuid id PK
        uuid application_id FK
        enum action
        enum from_status
        enum to_status
        uuid actor_id FK
        varchar remarks
        timestamptz created_at
    }
```

| Table | What it holds | Notes |
|---|---|---|
| `users` | Every person who signs in, whatever their role | `email` is unique. Passwords are stored as bcrypt hashes. Accounts are **deactivated, never deleted**, so the audit trail always points at a real person. |
| `loan_applications` | One row per loan application: applicant details, loan request, workflow state, bureau result and credit decision | Applicant details are a **snapshot taken at submission**, so a later profile change can't alter what was underwritten. Assignment (`assigned_ops_id`, `assigned_credit_id`) and the decision (`decided_by_id`, `decided_at`) are foreign keys to `users`. `version` supports optimistic locking. |
| `documents` | Metadata for each uploaded file | Re-uploads add a new row; older versions stay as history. The newest row per type is the one that counts. Who verified it, and when, is recorded. |
| `document_files` | The file bytes, one row per document | Kept separate so listing documents never loads file contents. Can be swapped for object storage without changing the API. |
| `application_status_history` | Append-only audit trail: every status change, who made it, when, and the remarks | Drives the timeline, the activity feed, and the turnaround figures. Rows are only ever inserted. |

**Integrity enforced by the database itself**, not just by the code:

| Rule | How |
|---|---|
| One open application per customer, even if two submissions race | Partial unique index on `customer_id` where the status isn't closed |
| Unique, gap-tolerant application numbers | Postgres sequence `application_no_seq` |
| Amount ₹10,000–₹50,00,000, tenure 6–84 months, income ≥ ₹15,000, rate 8–36%, sanctioned ≤ requested, file ≤ 5 MB | `CHECK` constraints |
| Values limited to the allowed options (status, role, document type, purpose and so on) | Postgres enum types |
| Fast dashboard and queue queries | Indexes on `status`, `created_at`, `decided_at`, `customer_id`, and both assignee columns |

## Workflow and what prevents unauthorised transitions

### How an application moves

| Stage | Who acts | What they can do | Moves to |
|---|---|---|---|
| **Application Submitted** | Operations executive | **Start review**: the application is assigned to them | Under Operations Review |
| **Under Operations Review** | The **assigned** operations executive | Verify or reject each document; **Request documents** (choose which, with a reason) | Pending Documents |
| | | **Forward to credit**: only when all 4 mandatory documents are verified. Runs the mock bureau check. | Under Credit Review |
| **Pending Documents** | The customer who owns it | Upload the requested files, then **Resubmit**: only when every requested type has a new upload | Under Operations Review |
| **Under Credit Review** | Credit manager | **Approve**: sanctioned amount (≤ requested), interest rate and remarks | Approved |
| | | **Reject**: reason of at least 10 characters | Rejected (final) |
| **Approved** | Credit manager | **Mark ready for disbursement** | Ready for Disbursement (hand-over) |

Admins can see everything but take no workflow actions. This keeps the people who manage access separate from the people who approve loans.

### What stops an unauthorised move

Every change goes through one endpoint: `POST /applications/:id/actions/:action`. The client names an **action** (`approve`); it can never send a target status. The server then runs these checks, in this order:

| # | Check | Failure |
|---|---|---|
| 1 | Valid, unexpired token, and the account is still active (reloaded on every request) | `401` / `403 ACCOUNT_DISABLED` |
| 2 | The caller may see this application (customers: only their own) | `404`, so its existence isn't revealed |
| 3 | The caller's role may perform this action (from the transition table) | `403 FORBIDDEN` |
| 4 | The application is in the action's "from" status | `409 INVALID_TRANSITION` |
| 5 | The `version` sent matches the current one, so nobody acts on stale data | `409 VERSION_CONFLICT` |
| 6 | The request body is valid (remarks, amounts, rates, document list) | `400 VALIDATION_ERROR` |
| 7 | Business rules: caller is the assigned reviewer, documents verified, documents re-uploaded, sanctioned ≤ requested | `422 GUARD_FAILED` with details |
| 8 | Status change, version + 1, and the audit row, **in one transaction** | — |

Four more layers back this up:

- **One table of rules.** All transitions are defined in one table, in [`backend/src/domain/workflow.ts`](backend/src/domain/workflow.ts). The same table works out which buttons each user sees (`availableActions`), so the UI can only offer what the server will accept. It is covered by unit tests.
- **Race-proof writes.** The update runs as `UPDATE … WHERE id = ? AND version = ? AND status = ?`. If two reviewers click at the same moment, exactly one succeeds. This is tested.
- **Document review is restricted** to the assigned operations executive, and only while the application is under operations review.
- **Every change is audited.** Each transition records who acted, when, and the remarks.

### Permission matrix

| Capability | Customer | Operations | Credit | Admin |
|---|:-:|:-:|:-:|:-:|
| Submit an application | ✅ | — | — | — |
| View applications | own only | all | all | all |
| Upload documents | own, while editable | — | — | — |
| Verify / reject documents | — | assigned only | — | — |
| Start review, request documents, forward to credit | — | ✅ (assigned) | — | — |
| Resubmit documents | own | — | — | — |
| Approve / reject, mark ready for disbursement | — | — | ✅ | — |
| See bureau score | — | ✅ | ✅ | ✅ |
| Dashboard | own figures | all | all | all |
| Manage users | — | — | — | ✅ |

## Repository layout

```
vallabhi-los/
├── docs/api-contract.md   the contract both sides follow (endpoints, shapes, rules, error codes)
├── frontend/              React 19, TypeScript, Vite, Tailwind v4, TanStack Query, React Hook Form + Zod
│   └── src/mocks/         in-browser mock API (MSW) used while the backend was being built
├── backend/               Express 5, TypeScript, Prisma 7, PostgreSQL, Zod, JWT
│   ├── prisma/            schema, migrations, seed
│   └── tests/             workflow unit tests + end-to-end API tests on a real database
└── render.yaml            Render deployment blueprint for the API
```

## Run locally

You need Node 22+ and Docker (for a local Postgres).

```bash
# 1. API (http://localhost:5000/api/v1)
cd backend
cp .env.example .env              # set JWT_SECRET to a long random string
docker compose up -d              # Postgres on port 5433
npm install
npx prisma migrate dev            # create the tables
npm run db:seed                   # demo users and applications
npm run dev

# 2. Frontend (http://localhost:5173), in a second terminal
cd frontend
cp .env.example .env.local        # set VITE_USE_MOCKS=false to use the API above
npm install
npm run dev
```

With `VITE_USE_MOCKS=true` the frontend runs entirely in the browser against the mock API, with no backend needed.

### Tests

```bash
cd backend && npm test      # 24 workflow unit tests + 27 API tests against Postgres
cd frontend && npm test     # workflow and seed tests for the mock API
```

The backend API tests walk the whole flow: submit, upload, request documents, resubmit, verify, forward, approve, disburse. They also cover every error case in the contract, and two reviewers acting on the same application at the same moment. See [`backend/README.md`](backend/README.md) for the test database setup.

## Deployment

| Part | Where | Notes |
|---|---|---|
| Database | Neon (PostgreSQL) | The app uses the pooled connection; migrations use the direct one |
| API | Render, from [`render.yaml`](render.yaml) | Root `backend/`. The build runs `prisma migrate deploy`. Set `DATABASE_URL`, `DIRECT_URL`, `CORS_ORIGIN` |
| Frontend | Vercel | Root `frontend/`, Vite preset. Set `VITE_USE_MOCKS=false`, `VITE_API_URL=https://<render-url>/api/v1` |

Load the demo data once with `npm run db:seed`, run from `backend/` with `DATABASE_URL` set to the Neon connection string. The seed refuses to run on a database that already has users unless you pass `--reset`.

## Design decisions

1. **Contract first.** I wrote [`docs/api-contract.md`](docs/api-contract.md) before any code. It fixes the endpoints, response shapes, error codes, the transition table and the order of checks. The frontend and backend were both built against it, so integrating them needed no changes.
2. **Frontend first, on a mock API.** The frontend was built against an in-browser mock API (MSW) that follows the contract. The UI could be finished and tested before the server existed. The mock's workflow rules, validation and dashboard maths were then reused in the backend, so both behave the same way.
3. **The client sends actions, not statuses.** A request says `approve`, never "set status to APPROVED". The server looks up the transition and checks it in a fixed order: visibility (404), role (403), current status (409), version (409), body (400), business rules (422). It also tells each user which actions are available, so the UI shows exactly what that user may do.
4. **No lost updates.** Every change requires the version the user last saw. The update only succeeds if that version is still current, and it is written together with its audit-trail row in one transaction. When two people act at once, one succeeds and the other is told to reload.
5. **Rules enforced twice.** Zod checks requests, and the database is the last line of defence:
   - a partial unique index allows one open application per customer, even if two submissions race
   - a sequence generates application numbers
   - `CHECK` constraints cover amounts, tenure, interest rate and file size
6. **Privacy by default.**
   - Another customer's application returns 404, so its existence isn't revealed.
   - Customers never receive the credit score.
   - Login gives the same response, in the same time, for an unknown email and a wrong password.
   - Login is rate-limited.
   - The user is reloaded on every request, so deactivating an account takes effect immediately.
7. **Files stored in Postgres.** Render's free disk is wiped on every deploy, so files on disk would disappear. Documents are kept in a separate `document_files` table, so lists never load file contents. Uploads are checked by their first bytes, not just the file name. At larger scale they would move to object storage behind signed URLs, which the contract already allows for.
8. **A server-side audit trail.** Every status change records who made it, when, and the remarks. That record drives the timeline, the activity feed, and the turnaround figures on the dashboard.

## Challenges

- **Keeping the mock and the real API identical.** I solved this by sharing the domain code (state machine, schemas, dashboard maths) between the frontend mock and the backend, and by running the same workflow tests against both.
- **Free-tier limits.** Render has no persistent disk and no pre-deploy step on the free plan, so files go to Postgres and migrations run during the build. The API also sleeps when idle; the README warns about the slow first request.
- **Concurrency.** Two reviewers picking up the same application is a real scenario at an NBFC. I covered it with the version check plus database constraints, and tested it with two requests fired at the same moment.
- **Dashboard trends.** Comparing a period with the previous one needed consistent weekly and monthly buckets. The same bucketing code runs in the mock and on the server, and the seed adds historical closed applications so the charts aren't empty.

## Scaling to a growing NBFC

The current design already separates the parts that would need to grow. A growing NBFC would extend it roughly in this order:

**Multiple loan products**
- Add a `loan_products` table holding each product's own limits, tenures, rates, required documents and eligibility rules, and give each application a `product_id`.
- Validation and the "mandatory documents" guard would read these limits from the product instead of fixed constants.
- Each product could also point at its own workflow definition. The state machine is already one table of rules, so a product-specific workflow (for example an extra legal check for secured loans, or a field visit for business loans) is a configuration change, not new code. Add maker–checker steps and amount-based approval levels (for example, above ₹25 lakh needs a senior credit manager).

**Branches and regions**
- Add `branches`, and give users and applications a `branch_id`.
- Visibility becomes "my branch, my region, or all", applied in the same place it is today (`visibleWhere`).
- Move from fixed roles to role + permission tables, so new roles (branch manager, regional credit head, auditor) are data, not code.

**Many more users and applications**
- *API:* the API keeps nothing in memory between requests, so it can run as several copies behind a load balancer. Neon's connection pooler is already in use.
- *Database:* add read replicas for dashboards. Move dashboard numbers to materialised views or a reporting store. Partition `application_status_history` by month.
- *Lists:* switch from page numbers to cursor-based pagination.
- *Files:* move documents to object storage (S3 or R2) with short-lived signed download links. The contract already allows this, so it needs no API change. Add virus scanning on upload.

**Real integrations and background work**
- Replace the mock bureau and KYC with real providers behind the same interfaces.
- Run those calls through a job queue, with retries and webhooks, so a slow bureau never blocks a request.
- Publish events such as `application.approved` for notifications (SMS, email, WhatsApp), the disbursement and loan management systems, and analytics.

**Compliance and operations**
- Encrypt PAN and other personal fields at rest, and mask them in the UI by role.
- Add data-retention rules. Move the audit trail to tamper-evident or write-once storage.
- Add SSO for staff, monitoring (OpenTelemetry), and alerts on turnaround-time limits.

**Codebase**
- Each module (auth, applications, documents, dashboard, users) already has its own routes, service and serializers. The heaviest areas, such as documents and decisioning, could be split into separate services when team size or load justifies it, without changing the API.

## Assumptions

These are listed in the contract (§7):
- one unsecured loan product, in INR
- one open application per customer
- the credit bureau and KYC are mocked
- rejection is final
- disbursement itself is out of scope
- staff accounts are created only by an admin
