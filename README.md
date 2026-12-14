# LoanFlow: Mini Loan Origination System

A loan origination system for **Vallabhi Capital**, an NBFC. It covers the path from a customer's application, through operations and credit review, to hand-over for disbursement. Each role sees and does only what it is allowed to.

| | |
|---|---|
| **Live app** | _https://&lt;vercel-url&gt;_ |
| **API** | _https://&lt;render-url&gt;/api/v1_ (health: `/api/v1/health`) |
| **API contract** | [`docs/api-contract.md`](docs/api-contract.md) |

> The API runs on Render's free plan, which sleeps when idle. The first request after a quiet spell can take 30–50 seconds while it wakes up.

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

### Data model

```mermaid
erDiagram
    users ||--o{ loan_applications : "applies (customer)"
    users ||--o{ loan_applications : "assigned ops / credit, decides"
    loan_applications ||--o{ documents : has
    documents ||--|| document_files : "bytes"
    loan_applications ||--o{ application_status_history : "audit trail"
    users ||--o{ application_status_history : acts
    users ||--o{ documents : verifies
```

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

## Assumptions

These are listed in the contract (§7):
- one unsecured loan product, in INR
- one open application per customer
- the credit bureau and KYC are mocked
- rejection is final
- disbursement itself is out of scope
- staff accounts are created only by an admin
