import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { QueryClientProvider } from '@tanstack/react-query'
import { RouterProvider } from 'react-router'
import { Toaster } from 'sonner'
import '@fontsource-variable/inter'
import './index.css'
import { router } from '@/app/router'
import { configError, env } from '@/config/env'
import { AuthProvider } from '@/features/auth/auth-provider'
import { queryClient } from '@/lib/query-client'

/** Plain screen for a misconfigured build, so a deploy never fails as a blank page. */
function renderConfigError(message: string) {
  console.error(`[LoanFlow] ${message}`)
  createRoot(document.getElementById('root')!).render(
    <main style={{ maxWidth: 560, margin: '15vh auto', padding: 24, fontFamily: 'system-ui, sans-serif', color: '#0f172a' }}>
      <h1 style={{ fontSize: 20, fontWeight: 600 }}>LoanFlow isn't configured</h1>
      <p style={{ marginTop: 8, color: '#475569' }}>This build is missing its environment settings:</p>
      <pre style={{ marginTop: 12, padding: 12, background: '#f1f5f9', borderRadius: 8, whiteSpace: 'pre-wrap' }}>{message}</pre>
      <p style={{ marginTop: 12, color: '#475569' }}>
        Set <code>VITE_USE_MOCKS</code> and <code>VITE_API_URL</code> for the deployment, then rebuild.
      </p>
    </main>,
  )
}

async function bootstrap() {
  if (configError) return renderConfigError(configError)

  // The mock API is only loaded and started when VITE_USE_MOCKS=true.
  if (env.useMocks) {
    const { startMockApi } = await import('@/mocks/browser')
    await startMockApi()
  }

  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          <RouterProvider router={router} />
          <Toaster position="top-right" richColors closeButton />
        </AuthProvider>
      </QueryClientProvider>
    </StrictMode>,
  )
}

void bootstrap()
