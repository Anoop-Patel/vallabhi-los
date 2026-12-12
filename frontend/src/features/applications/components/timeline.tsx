import { ArrowRight } from 'lucide-react'
import { ROLE_SHORT_LABEL, STATUS_META, TIMELINE_ACTION_LABEL, TONE_CLASSES } from '@/constants/display'
import { cn } from '@/lib/cn'
import { formatDateTime, formatRelative } from '@/lib/format'
import type { TimelineEntry } from '@/types/models'

/** Audit trail of every status change: who, when, from → to, and why. */
export function Timeline({ entries }: { entries: TimelineEntry[] }) {
  const ordered = [...entries].reverse() // newest first
  return (
    <ol className="relative space-y-6">
      {ordered.map((entry, index) => {
        const meta = STATUS_META[entry.toStatus]
        const Icon = meta.icon
        return (
          <li key={entry.id} className="relative flex gap-4">
            {index < ordered.length - 1 && (
              <span className="absolute top-9 bottom-[-1.5rem] left-4 w-px bg-slate-200" aria-hidden="true" />
            )}
            <span
              className={cn(
                'relative flex size-8 shrink-0 items-center justify-center rounded-full border',
                TONE_CLASSES[meta.tone].soft,
              )}
            >
              <Icon className={cn('size-4', TONE_CLASSES[meta.tone].icon)} aria-hidden="true" />
            </span>
            <div className="min-w-0 flex-1 pt-0.5">
              <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                <p className="text-sm font-medium text-slate-900">{TIMELINE_ACTION_LABEL[entry.action]}</p>
                <time dateTime={entry.createdAt} title={formatDateTime(entry.createdAt)} className="text-xs text-slate-500">
                  {formatRelative(entry.createdAt)}
                </time>
              </div>
              <p className="mt-0.5 text-xs text-slate-500">
                by <span className="font-medium text-slate-700">{entry.actor.name}</span> · {ROLE_SHORT_LABEL[entry.actor.role]}
              </p>
              {entry.fromStatus && (
                <p className="mt-1 flex flex-wrap items-center gap-1 text-xs text-slate-500">
                  {STATUS_META[entry.fromStatus].label}
                  <ArrowRight className="size-3" aria-label="to" />
                  <span className="text-slate-700">{meta.label}</span>
                </p>
              )}
              {entry.remarks && (
                <blockquote className="mt-2 rounded-lg border-l-2 border-slate-300 bg-slate-50 px-3 py-2 text-sm text-slate-700">
                  {entry.remarks}
                </blockquote>
              )}
            </div>
          </li>
        )
      })}
    </ol>
  )
}
