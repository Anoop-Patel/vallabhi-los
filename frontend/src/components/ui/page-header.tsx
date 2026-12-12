import type { ReactNode } from 'react'
import type { LucideIcon } from 'lucide-react'
import { IconTile, type TileTone } from './icon-tile'

/** Page title row. `icon` renders the dark tile used in the reference headers. */
export function PageHeader({
  title,
  description,
  actions,
  eyebrow,
  icon,
  iconTone = 'dark',
}: {
  title: ReactNode
  description?: ReactNode
  actions?: ReactNode
  eyebrow?: ReactNode
  icon?: LucideIcon
  iconTone?: TileTone
}) {
  return (
    <div className="mb-6 flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
      <div className="flex min-w-0 items-center gap-4">
        {icon && <IconTile icon={icon} tone={iconTone} size="lg" />}
        <div className="min-w-0">
          {eyebrow && <div className="mb-1.5">{eyebrow}</div>}
          <h1 className="truncate text-[22px] font-semibold tracking-tight text-slate-900 sm:text-2xl">{title}</h1>
          {description && <p className="mt-0.5 text-sm text-slate-500">{description}</p>}
        </div>
      </div>
      {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
    </div>
  )
}
