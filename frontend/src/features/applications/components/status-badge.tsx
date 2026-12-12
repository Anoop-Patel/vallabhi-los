import { Badge } from '@/components/ui/badge'
import { STATUS_META } from '@/constants/display'
import type { ApplicationStatus } from '@/types/enums'

export function StatusBadge({ status, size }: { status: ApplicationStatus; size?: 'sm' | 'md' }) {
  const meta = STATUS_META[status]
  return (
    <Badge tone={meta.tone} icon={meta.icon} size={size}>
      {meta.label}
    </Badge>
  )
}
