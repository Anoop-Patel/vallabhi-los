import { isRouteErrorResponse, useRouteError } from 'react-router'
import { AlertOctagon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { EmptyState } from '@/components/ui/feedback'

/** Last-resort error boundary for render errors and failed lazy chunks. */
export function RouteError() {
  const error = useRouteError()
  const message = isRouteErrorResponse(error)
    ? `${error.status} ${error.statusText}`
    : error instanceof Error
      ? error.message
      : 'Unknown error'

  if (import.meta.env.DEV) console.error(error)

  return (
    <div className="flex min-h-dvh items-center justify-center bg-slate-50 p-6">
      <EmptyState
        icon={AlertOctagon}
        title="Something went wrong"
        description={
          <>
            The page failed to load. Reloading usually fixes this.
            <span className="mt-2 block font-mono text-xs text-slate-400">{message}</span>
          </>
        }
        action={<Button onClick={() => window.location.assign('/dashboard')}>Reload app</Button>}
      />
    </div>
  )
}
