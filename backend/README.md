# LoanFlow API

REST API for the LoanFlow mini Loan Origination System (Vallabhi Capital).
It implements [`docs/api-contract.md`](../docs/api-contract.md) exactly, and that contract is the source of truth.

**Stack:** Node 22, Express 5, TypeScript, Prisma 7 + PostgreSQL (Neon in production), Zod, JWT, Vitest + Supertest.

## Run locally

```bash
cd backend
cp .env.example .env          # then set JWT_SECRET (see the comment in the file)
docker compose up -d          # local Postgres on port 5433
npm install
npx prisma migrate dev        # creates the tables
npm run db:seed               # demo users + an application in every status
npm run dev                   # http://localhost:5000/api/v1
```

To point the frontend at this server, set the following in `frontend/.env.local`:
- `VITE_USE_MOCKS=false`
- `VITE_API_URL=http://localhost:5000/api/v1`

Demo accounts are listed in the contract (§8), for example `ops@vallabhi.in` / `Ops@1234`.

## Tests

```bash
docker compose exec db createdb -U loanflow loanflow_test   # once
npm test
```

- **Unit tests:** `tests/workflow.test.ts` covers the state machine, guards and permissions.
- **API tests:** `tests/api.test.ts` runs against a real Postgres database (`TEST_DATABASE_URL`). It walks through the full workflow:
  - submit, upload, request documents, resubmit, verify, forward, approve, disburse
  - every error case in the contract
  - two reviewers acting at the same moment
- **Safety:** the test setup wipes and reseeds the database, so it only runs against a database whose name contains `test`.

## Structure

```
src/
  domain/        enums, Zod schemas, state machine, dashboard maths
                 (shared word for word with the frontend mock API)
  modules/       one folder per resource: routes, service, serializers
  middleware/    authenticate / authorize, error envelope
  http/          HttpError, response and query helpers
prisma/
  schema.prisma  tables (snake_case), enums, indexes
  migrations/    SQL; the init migration adds hand-written constraints
  seed.ts        demo data, replayed through the workflow
```

## Design notes

- **The server owns the workflow.**
  - Clients send an *action* (`/applications/:id/actions/approve`), never a target status.
  - Each action is checked in the contract's order: visibility, role, current status, version, body, guards.
  - `availableActions` and `permissions` are computed for each viewer, so the UI never re-implements the rules.
- **Concurrency.** A transition is an `UPDATE … WHERE id = ? AND version = ?` inside a transaction, together with its history row. If two users act at once, exactly one wins and the other gets `409 VERSION_CONFLICT`.
- **Rules enforced in the database too.**
  - A partial unique index allows only one open application per customer.
  - A sequence generates application numbers.
  - `CHECK` constraints cover amounts, tenure, interest rate and file size.
- **Privacy.**
  - Applications a caller isn't allowed to see return `404`, never `403`.
  - Customers never receive the bureau score.
  - Login gives the same error for an unknown email and a wrong password, and takes the same time for both.
  - Login is rate-limited.
- **Accounts take effect immediately.** The user is loaded from the database on every request, so a deactivation or role change applies at once, not when the token expires.
- **Uploads.**
  - Uploads are held in memory, capped at 5 MB.
  - The file type is checked from the file's first bytes, not just the type the browser reports.
  - Files are stored in Postgres (`document_files`, separate from document metadata), which keeps deployment to a single database.
  - For large volumes, files would move to object storage served through signed URLs. The contract already allows a `302` response for that.

## Deploy (Render + Neon)

`render.yaml` in the repo root defines the service. When you create it, Render asks for these values:

- `DATABASE_URL`: the Neon **pooled** connection string (`…-pooler…/neondb?sslmode=require`)
- `DIRECT_URL`: the Neon **direct** connection string, used for migrations
- `CORS_ORIGIN`: the Vercel URL of the frontend

The build applies migrations (`prisma migrate deploy`). Seed the demo data once with `npm run db:seed`, run with `DATABASE_URL` set to the Neon URL.
