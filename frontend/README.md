# LoanFlow — Frontend

React single-page app for the Vallabhi Capital Loan Origination System.
It implements the API contract in [`../docs/api-contract.md`](../docs/api-contract.md).

## Quick start

```bash
cd frontend
npm install
cp .env.example .env.local   # VITE_USE_MOCKS=true by default
npm run dev                  # http://localhost:5173
```

With `VITE_USE_MOCKS=true`, the whole API runs in the browser (Mock Service Worker), so no backend is needed.
Use the **demo accounts** on the login page to sign in as each role. "Reset demo data" in the sidebar restores the seed.

To use the real backend, set:

```
VITE_USE_MOCKS=false
VITE_API_URL=https://<your-api-host>/api/v1
```

| Script | What it does |
|---|---|
| `npm run dev` | Dev server |
| `npm run build` | Type-check + production build |
| `npm run typecheck` | TypeScript only |
| `npm run lint` | oxlint |
| `npm test` | Unit tests (workflow rules, validation, seed integrity) |

## Stack

| Concern | Choice | Why |
|---|---|---|
| UI | React 19 + TypeScript (strict) | Type safety end to end, typed contract |
| Build | Vite | Fast dev server, code-split production build |
| Styling | Tailwind CSS v4 | Consistent design tokens, no CSS drift |
| Server state | TanStack Query | Caching, invalidation, loading/error states |
| Routing | React Router (data router, lazy routes) | Each role only downloads the screens it opens |
| Forms | React Hook Form + Zod | One schema for client and (mock) server validation |
| Mock API | MSW | Real HTTP calls, so switching to the backend changes no UI code |

## Structure

```
src/
├── app/            router, route error boundary, 404
├── components/
│   ├── layout/     app shell, sidebar, role-based navigation
│   └── ui/         design-system primitives (Button, Field, Dialog, Badge…)
├── features/       one folder per domain
│   ├── auth/       login, register, session provider, route guards
│   ├── applications/  list, detail, new-application wizard, workflow actions, documents
│   ├── dashboard/  KPI tiles, status breakdown, role-specific work queues
│   └── users/      admin user management
├── lib/            API client, error normalisation, formatting
├── schemas/        Zod validation rules (shared with the mock API)
├── types/          TypeScript mirror of the API contract
├── constants/      labels, colours, icons, demo accounts
└── mocks/          in-browser API: handlers + "server" (db, workflow engine, seed)
```

## Design decisions

- **The server decides what a user can do.** Each application response includes
  `availableActions` and `permissions`. The UI renders buttons from these and contains no workflow rules.
  Route guards exist only for UX; the API checks role, ownership and status on every call.
- **The client sends actions, not statuses.** `POST /applications/:id/actions/approve`, never `status: "APPROVED"`.
- **Optimistic concurrency.** Every action carries the application's `version`. If two people act at
  once, the second gets `409 VERSION_CONFLICT`, sees a notice and the latest data is reloaded.
- **One error shape.** Every failure becomes an `ApiError` (`code`, `message`, `details`); field details
  are mapped onto form fields.
- **The workflow engine is pure and tested.** `mocks/server/workflow.ts` holds the transition table,
  guards and permissions with no I/O. The backend service layer reuses the same logic.
- **The URL holds the filters.** Application list filters, search, sort and page are in the query
  string, so views can be shared and the back button works.
- **Accessibility.** Native `<dialog>` modals, labelled fields with `aria-describedby` errors, status
  shown by icon and text (never colour alone), keyboard-reachable rows, and a skip link.

## Deploying to Vercel

Import the repository, set **Root Directory** to `frontend`, and add the environment variables above.
`vercel.json` rewrites all paths to `index.html` for client-side routing.
