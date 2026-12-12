import { setupWorker } from 'msw/browser'
import { applicationHandlers } from './handlers/applications'
import { authHandlers } from './handlers/auth'
import { dashboardHandlers, userHandlers } from './handlers/dashboard-and-users'
import { documentHandlers } from './handlers/documents'

export const worker = setupWorker(
  ...authHandlers,
  ...applicationHandlers,
  ...documentHandlers,
  ...dashboardHandlers,
  ...userHandlers,
)

export async function startMockApi() {
  await worker.start({
    quiet: true,
    // Let Vite assets, fonts etc. through; only /api is mocked
    onUnhandledFrame: 'bypass',
  })
}

export { resetDb } from './server/db'
