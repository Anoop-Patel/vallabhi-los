import { FileQuestion } from 'lucide-react'
import { ButtonLink } from '@/components/ui/button'
import { EmptyState } from '@/components/ui/feedback'

export function NotFoundPage() {
  return (
    <EmptyState
      icon={FileQuestion}
      title="Page not found"
      description="The page you're looking for doesn't exist or you don't have access to it."
      action={<ButtonLink to="/dashboard">Back to dashboard</ButtonLink>}
      className="py-24"
    />
  )
}
