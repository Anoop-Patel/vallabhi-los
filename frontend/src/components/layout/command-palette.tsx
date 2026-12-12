import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router'
import { useQuery } from '@tanstack/react-query'
import {
  ArrowRight,
  CheckCircle2,
  CornerDownLeft,
  FilePlus2,
  FileSearch,
  FileWarning,
  FolderKanban,
  Network,
  Scale,
  Search,
  ShieldCheck,
  UserPlus,
  Wallet,
  type LucideIcon,
} from 'lucide-react'
import { useCurrentUser } from '@/features/auth/use-auth'
import { applicationsApi } from '@/features/applications/api'
import { STATUS_META } from '@/constants/display'
import { useDebouncedValue } from '@/lib/use-debounced-value'
import { formatINRCompact } from '@/lib/format'
import { cn } from '@/lib/cn'
import type { Role } from '@/types/enums'
import { Kbd } from '@/components/ui/badge'
import { IconTile, Watermark, type TileTone } from '@/components/ui/icon-tile'
import { Spinner } from '@/components/ui/spinner'
import { NAV_ITEMS } from './nav'

interface Command {
  id: string
  label: string
  hint?: string
  icon: LucideIcon
  tone?: TileTone
  to: string
  group: 'actions' | 'pages' | 'applications'
}

/** Role-specific shortcuts shown as tiles, the way the reference palette does. */
const QUICK_ACTIONS: Record<Role, Omit<Command, 'group'>[]> = {
  CUSTOMER: [
    { id: 'apply', label: 'Apply for a loan', hint: 'Start a new application', icon: FilePlus2, tone: 'brand', to: '/applications/new' },
    { id: 'mine', label: 'My applications', hint: 'Track status and documents', icon: FolderKanban, tone: 'blue', to: '/applications' },
  ],
  OPS: [
    { id: 'action', label: 'Needs my action', hint: 'Assigned to you', icon: FileSearch, tone: 'brand', to: '/applications?tab=action' },
    { id: 'new', label: 'New submissions', hint: 'Waiting to be picked up', icon: FolderKanban, tone: 'blue', to: '/applications?tab=review' },
    { id: 'docs', label: 'Pending documents', hint: 'Waiting on customers', icon: FileWarning, tone: 'amber', to: '/applications?tab=docs' },
  ],
  CREDIT: [
    { id: 'action', label: 'Credit queue', hint: 'Ready for a decision', icon: Scale, tone: 'brand', to: '/applications?tab=action' },
    { id: 'approved', label: 'Approved', hint: 'Mark ready for disbursement', icon: CheckCircle2, tone: 'teal', to: '/applications?tab=approved' },
    { id: 'disbursed', label: 'Ready to disburse', hint: 'Handed over to finance', icon: Wallet, tone: 'violet', to: '/applications?tab=disbursed' },
  ],
  ADMIN: [
    { id: 'users-new', label: 'Add a team member', hint: 'Create staff account', icon: UserPlus, tone: 'brand', to: '/users?new=1' },
    { id: 'hierarchy', label: 'Team hierarchy', hint: 'Departments and reporting', icon: Network, tone: 'blue', to: '/users?view=hierarchy' },
    { id: 'roles', label: 'Roles & permissions', hint: 'Who can do what', icon: ShieldCheck, tone: 'violet', to: '/users?view=roles' },
  ],
}

type Category = 'all' | Command['group']
const CATEGORIES: { value: Category; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'actions', label: 'Quick actions' },
  { value: 'pages', label: 'Pages' },
  { value: 'applications', label: 'Applications' },
]

export function CommandPalette({ open, onClose }: { open: boolean; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    const dialog = ref.current
    if (!dialog) return
    if (open && !dialog.open) dialog.showModal()
    if (!open && dialog.open) dialog.close()
  }, [open])

  return (
    <dialog
      ref={ref}
      aria-label="Search and jump"
      onCancel={(e) => {
        e.preventDefault()
        onClose()
      }}
      onClick={(e) => e.target === ref.current && onClose()}
      className="mx-auto mt-[10vh] w-[calc(100%-2rem)] max-w-2xl overflow-hidden rounded-3xl bg-white p-0 shadow-2xl ring-1 ring-slate-900/10 open:animate-pop"
    >
      {open && <PaletteBody onClose={onClose} />}
    </dialog>
  )
}

function PaletteBody({ onClose }: { onClose: () => void }) {
  const user = useCurrentUser()
  const navigate = useNavigate()
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState<Category>('all')
  const [active, setActive] = useState(0)
  const listRef = useRef<HTMLDivElement>(null)
  const debounced = useDebouncedValue(query.trim(), 250)

  const search = useQuery({
    queryKey: ['palette-search', debounced],
    queryFn: () => applicationsApi.list({ search: debounced, pageSize: 6, page: 1 }),
    enabled: debounced.length >= 2,
    staleTime: 15_000,
  })

  const quick = useMemo<Command[]>(() => QUICK_ACTIONS[user.role].map((c) => ({ ...c, group: 'actions' })), [user.role])
  const pages = useMemo<Command[]>(
    () =>
      NAV_ITEMS.filter((item) => item.roles.includes(user.role)).map((item) => ({
        id: `page-${item.label}`,
        label: item.label,
        icon: item.icon,
        to: item.to,
        group: 'pages',
        hint: 'Page',
      })),
    [user.role],
  )
  const apps = useMemo<Command[]>(
    () =>
      debounced.length >= 2
        ? (search.data?.data ?? []).map((a) => ({
            id: a.id,
            label: `${a.applicationNo} · ${a.applicantName}`,
            hint: `${formatINRCompact(a.loanAmount)} · ${STATUS_META[a.status].label}`,
            icon: STATUS_META[a.status].icon,
            to: `/applications/${a.id}`,
            group: 'applications',
          }))
        : [],
    [debounced, search.data],
  )

  const q = query.trim().toLowerCase()
  const matches = (c: Command) => !q || `${c.label} ${c.hint ?? ''}`.toLowerCase().includes(q)
  const sections: { title: string; group: Command['group']; items: Command[] }[] = [
    { title: 'Quick actions', group: 'actions' as const, items: quick.filter(matches) },
    { title: 'Pages', group: 'pages' as const, items: pages.filter(matches) },
    { title: 'Applications', group: 'applications' as const, items: apps },
  ].filter((s) => (category === 'all' || s.group === category) && s.items.length > 0)

  const flat = sections.flatMap((s) => s.items)
  const activeIndex = Math.min(active, Math.max(flat.length - 1, 0))

  const go = (command: Command | undefined) => {
    if (!command) return
    onClose()
    navigate(command.to)
  }

  useEffect(() => {
    listRef.current?.querySelector(`[data-index="${activeIndex}"]`)?.scrollIntoView({ block: 'nearest' })
  }, [activeIndex])

  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setActive((activeIndex + 1) % Math.max(flat.length, 1))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setActive((activeIndex - 1 + flat.length) % Math.max(flat.length, 1))
    } else if (e.key === 'Enter') {
      e.preventDefault()
      go(flat[activeIndex])
    }
  }

  const showTiles = !q && (category === 'all' || category === 'actions')
  // Tiles take indexes 0..quick-1; list rows continue after them.
  let offset = showTiles ? quick.length : 0
  const rowSections = sections
    .filter((s) => !(showTiles && s.group === 'actions'))
    .map((s) => {
      const start = offset
      offset += s.items.length
      return { ...s, start }
    })

  return (
    <div onKeyDown={onKey}>
      <div className="flex items-center gap-3 border-b border-slate-100 px-5">
        <Search className="size-5 text-brand-700" aria-hidden="true" />
        <input
          autoFocus
          value={query}
          onChange={(e) => {
            setQuery(e.target.value)
            setActive(0)
          }}
          placeholder={user.role === 'CUSTOMER' ? 'Search pages or your application number…' : 'Search pages, application number or applicant…'}
          className="h-16 flex-1 bg-transparent text-[15px] text-slate-900 outline-none placeholder:text-slate-400"
          aria-label="Search"
          role="combobox"
          aria-expanded="true"
          aria-controls="palette-results"
          aria-activedescendant={flat[activeIndex] ? `palette-${activeIndex}` : undefined}
        />
        {search.isFetching && <Spinner className="size-4 text-slate-400" />}
        <Kbd>Esc</Kbd>
      </div>

      <div className="flex gap-1 border-b border-slate-100 px-4 py-2.5">
        {CATEGORIES.map((c) => (
          <button
            key={c.value}
            type="button"
            onClick={() => {
              setCategory(c.value)
              setActive(0)
            }}
            className={cn(
              'h-8 rounded-full px-3.5 text-[13px] font-medium transition-colors',
              category === c.value ? 'bg-brand-700 text-white' : 'text-slate-500 hover:bg-slate-100 hover:text-slate-800',
            )}
          >
            {c.label}
          </button>
        ))}
      </div>

      <div ref={listRef} id="palette-results" role="listbox" aria-label="Results" className="max-h-[55vh] overflow-y-auto p-3">
        {showTiles && (
          <div className="mb-3 grid gap-2.5 sm:grid-cols-3">
            {quick.map((c) => {
              const index = quick.indexOf(c)
              const isActive = index === activeIndex
              return (
                <button
                  key={c.id}
                  type="button"
                  data-index={index}
                  id={`palette-${index}`}
                  role="option"
                  aria-selected={isActive}
                  onClick={() => go(c)}
                  onPointerMove={() => setActive(index)}
                  className={cn(
                    'relative overflow-hidden rounded-2xl border p-4 text-left transition-all',
                    isActive ? 'border-brand-300 bg-brand-50/60 ring-2 ring-brand-100' : 'border-slate-200 hover:border-slate-300',
                  )}
                >
                  <IconTile icon={c.icon} tone={c.tone} size="sm" />
                  <p className="mt-3 text-sm font-semibold text-slate-900">{c.label}</p>
                  <p className="mt-0.5 text-xs text-slate-500">{c.hint}</p>
                  <Watermark icon={c.icon} className="size-16" />
                </button>
              )
            })}
          </div>
        )}

        {rowSections.map((section) => (
          <div key={section.group} className="mb-2">
            <p className="px-2 pt-2 pb-1.5 text-[11px] font-semibold tracking-[0.08em] text-slate-400 uppercase">{section.title}</p>
            {section.items.map((c, n) => {
              const i = section.start + n
              return (
                <PaletteRow key={c.id} index={i} active={i === activeIndex} onSelect={() => go(c)} onHover={() => setActive(i)} icon={c.icon} hint={c.hint}>
                  {c.label}
                </PaletteRow>
              )
            })}
          </div>
        ))}

        {flat.length === 0 && (
          <div className="px-6 py-10 text-center">
            <p className="text-sm font-medium text-slate-700">{debounced.length >= 2 && search.isFetching ? 'Searching…' : 'No results'}</p>
            <p className="mt-1 text-xs text-slate-500">Try an application number such as VC-2026-000101, or a name.</p>
          </div>
        )}
      </div>

      <div className="flex items-center gap-4 border-t border-slate-100 bg-slate-50/70 px-5 py-2.5 text-[11px] text-slate-500">
        <span className="flex items-center gap-1">
          <Kbd>↑</Kbd>
          <Kbd>↓</Kbd> to navigate
        </span>
        <span className="flex items-center gap-1">
          <Kbd>
            <CornerDownLeft className="size-3" />
          </Kbd>
          to open
        </span>
        <span className="flex items-center gap-1">
          <Kbd>Esc</Kbd> to close
        </span>
      </div>
    </div>
  )
}

function PaletteRow({
  index,
  active,
  onSelect,
  onHover,
  icon: Icon,
  hint,
  children,
}: {
  index: number
  active: boolean
  onSelect: () => void
  onHover: () => void
  icon: LucideIcon
  hint?: string
  children: ReactNode
}) {
  return (
    <button
      type="button"
      role="option"
      id={`palette-${index}`}
      data-index={index}
      aria-selected={active}
      onClick={onSelect}
      onPointerMove={onHover}
      className={cn('flex w-full items-center gap-3 rounded-xl px-2.5 py-2 text-left transition-colors', active ? 'bg-slate-100' : 'hover:bg-slate-50')}
    >
      <span className={cn('flex size-8 shrink-0 items-center justify-center rounded-lg', active ? 'bg-white text-brand-700 shadow-sm' : 'bg-slate-100 text-slate-500')}>
        <Icon className="size-4" aria-hidden="true" />
      </span>
      <span className="min-w-0 flex-1 truncate text-sm font-medium text-slate-800">{children}</span>
      {hint && <span className="hidden truncate text-xs text-slate-400 sm:block">{hint}</span>}
      <ArrowRight className={cn('size-4 text-slate-300', !active && 'invisible')} aria-hidden="true" />
    </button>
  )
}
