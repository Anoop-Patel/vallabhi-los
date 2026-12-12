import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { Check, ChevronDown, Search, type LucideIcon } from 'lucide-react'
import { cn } from '@/lib/cn'

export interface SelectOption<T extends string = string> {
  value: T
  label: string
  description?: string
  icon?: LucideIcon
  /** Tailwind bg-* class for a small status dot. */
  dot?: string
  count?: number
  disabled?: boolean
}

interface SelectMenuProps<T extends string> {
  value: T | undefined
  onChange: (value: T) => void
  options: SelectOption<T>[]
  placeholder?: string
  /** "field" matches form inputs; "pill" is the compact toolbar style. */
  variant?: 'field' | 'pill'
  /** Shown before the value in the trigger, e.g. "Sort:". */
  prefix?: ReactNode
  leadingIcon?: LucideIcon
  searchable?: boolean
  disabled?: boolean
  className?: string
  menuClassName?: string
  id?: string
  name?: string
  onBlur?: () => void
  'aria-label'?: string
  'aria-invalid'?: boolean
  'aria-describedby'?: string
}

/**
 * Custom listbox replacing the native <select>: icons, descriptions, counts, a check on the
 * selected row, type-ahead, optional search, and flipping above the trigger near the viewport edge.
 * The menu is portalled into the nearest open <dialog> (top layer) or <body>, so it is never clipped.
 */
export function SelectMenu<T extends string>({
  value,
  onChange,
  options,
  placeholder = 'Select…',
  variant = 'field',
  prefix,
  leadingIcon: LeadingIcon,
  searchable,
  disabled,
  className,
  menuClassName,
  id,
  name,
  onBlur,
  ...aria
}: SelectMenuProps<T>) {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [active, setActive] = useState(0)
  const [container, setContainer] = useState<HTMLElement | null>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const menuRef = useRef<HTMLDivElement>(null)
  const listRef = useRef<HTMLUListElement>(null)
  const searchRef = useRef<HTMLInputElement>(null)
  const typeahead = useRef({ text: '', at: 0 })
  const listId = useId()
  const showSearch = searchable ?? options.length > 8

  const selected = options.find((o) => o.value === value)
  const visible = useMemo(() => {
    const q = query.trim().toLowerCase()
    return q ? options.filter((o) => `${o.label} ${o.description ?? ''}`.toLowerCase().includes(q)) : options
  }, [options, query])

  const openMenu = () => {
    if (disabled) return
    const trigger = triggerRef.current
    setContainer((trigger?.closest('dialog[open]') as HTMLElement | null) ?? document.body)
    setQuery('')
    setActive(Math.max(0, options.findIndex((o) => o.value === value)))
    setOpen(true)
  }

  const close = (refocus = true) => {
    setOpen(false)
    if (refocus) triggerRef.current?.focus()
    onBlur?.()
  }

  const choose = (option: SelectOption<T> | undefined) => {
    if (!option || option.disabled) return
    onChange(option.value)
    close()
  }

  // Position against the trigger; flip upwards when there is no room below.
  useLayoutEffect(() => {
    if (!open) return
    const place = () => {
      const trigger = triggerRef.current
      const menu = menuRef.current
      if (!trigger || !menu) return
      const rect = trigger.getBoundingClientRect()
      const height = menu.offsetHeight
      const below = window.innerHeight - rect.bottom
      const flip = below < height + 12 && rect.top > below
      menu.style.minWidth = `${rect.width}px`
      menu.style.left = `${Math.min(rect.left, window.innerWidth - menu.offsetWidth - 8)}px`
      menu.style.top = flip ? `${rect.top - height - 6}px` : `${rect.bottom + 6}px`
      menu.dataset.side = flip ? 'top' : 'bottom'
    }
    place()
    window.addEventListener('resize', place)
    window.addEventListener('scroll', place, true)
    return () => {
      window.removeEventListener('resize', place)
      window.removeEventListener('scroll', place, true)
    }
  }, [open, visible.length])

  // Focus the menu on open; close on outside pointer.
  useEffect(() => {
    if (!open) return
    ;(showSearch ? searchRef.current : listRef.current)?.focus({ preventScroll: true })
    const onPointer = (e: PointerEvent) => {
      const target = e.target as Node
      if (!menuRef.current?.contains(target) && !triggerRef.current?.contains(target)) close(false)
    }
    document.addEventListener('pointerdown', onPointer)
    return () => document.removeEventListener('pointerdown', onPointer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])

  // Keep the active row in view.
  useEffect(() => {
    if (!open) return
    listRef.current?.querySelector<HTMLElement>(`[data-index="${active}"]`)?.scrollIntoView({ block: 'nearest' })
  }, [active, open])

  const move = (delta: number) => {
    if (!visible.length) return
    let next = active
    for (let i = 0; i < visible.length; i++) {
      next = (next + delta + visible.length) % visible.length
      if (!visible[next]?.disabled) break
    }
    setActive(next)
  }

  const onMenuKey = (e: React.KeyboardEvent) => {
    switch (e.key) {
      case 'ArrowDown':
        e.preventDefault()
        move(1)
        break
      case 'ArrowUp':
        e.preventDefault()
        move(-1)
        break
      case 'Home':
        e.preventDefault()
        setActive(0)
        break
      case 'End':
        e.preventDefault()
        setActive(visible.length - 1)
        break
      case 'Enter':
        e.preventDefault()
        choose(visible[active])
        break
      case 'Escape':
        e.preventDefault()
        e.stopPropagation() // don't close a surrounding <dialog>
        close()
        break
      case 'Tab':
        close(false)
        break
      default:
        if (!showSearch && e.key.length === 1) {
          const now = Date.now()
          const t = typeahead.current
          t.text = now - t.at > 600 ? e.key.toLowerCase() : t.text + e.key.toLowerCase()
          t.at = now
          const hit = visible.findIndex((o) => o.label.toLowerCase().startsWith(t.text))
          if (hit >= 0) setActive(hit)
        }
    }
  }

  const isPill = variant === 'pill'

  return (
    <>
      <button
        ref={triggerRef}
        id={id}
        name={name}
        type="button"
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        aria-label={aria['aria-label']}
        aria-invalid={aria['aria-invalid']}
        aria-describedby={aria['aria-describedby']}
        onClick={() => (open ? close() : openMenu())}
        onKeyDown={(e) => {
          if (['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(e.key)) {
            e.preventDefault()
            openMenu()
          }
        }}
        className={cn(
          'group flex items-center gap-2 text-left transition-all focus-visible:outline-none disabled:cursor-not-allowed',
          isPill
            ? 'h-9 rounded-full bg-white pr-2.5 pl-3.5 text-[13px] font-medium text-slate-700 shadow-xs ring-1 ring-inset ring-slate-200 hover:ring-slate-300 focus-visible:ring-2 focus-visible:ring-brand-500'
            : 'h-11 w-full rounded-xl bg-white pr-3 pl-3.5 text-sm text-slate-900 shadow-xs ring-1 ring-inset ring-slate-200 hover:ring-slate-300 focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:shadow-[0_0_0_4px_var(--color-brand-100)] disabled:bg-slate-50 disabled:text-slate-500 aria-invalid:ring-rose-300',
          open && 'ring-2 ring-brand-500',
          className,
        )}
      >
        {LeadingIcon && <LeadingIcon className="size-4 shrink-0 text-slate-400" aria-hidden="true" />}
        {prefix && <span className="shrink-0 text-slate-400">{prefix}</span>}
        {selected?.dot && <span className={cn('size-2 shrink-0 rounded-full', selected.dot)} aria-hidden="true" />}
        {selected?.icon && !LeadingIcon && <selected.icon className="size-4 shrink-0 text-slate-500" aria-hidden="true" />}
        <span className={cn('min-w-0 flex-1 truncate', !selected && 'text-slate-400')}>{selected?.label ?? placeholder}</span>
        <ChevronDown className={cn('size-4 shrink-0 text-slate-400 transition-transform', open && 'rotate-180 text-brand-600')} aria-hidden="true" />
      </button>

      {open &&
        container &&
        createPortal(
          <div
            ref={menuRef}
            className={cn(
              'fixed z-[60] max-w-[min(24rem,calc(100vw-1rem))] animate-pop overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-pop',
              menuClassName,
            )}
            onKeyDown={onMenuKey}
          >
            {showSearch && (
              <div className="border-b border-slate-100 p-2">
                <div className="relative">
                  <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
                  <input
                    ref={searchRef}
                    value={query}
                    onChange={(e) => {
                      setQuery(e.target.value)
                      setActive(0)
                    }}
                    placeholder="Search…"
                    aria-label="Search options"
                    aria-controls={listId}
                    aria-activedescendant={visible[active] ? `${listId}-${active}` : undefined}
                    className="h-9 w-full rounded-xl bg-slate-50 pr-3 pl-9 text-sm outline-none ring-1 ring-inset ring-slate-200 focus:ring-brand-400"
                  />
                </div>
              </div>
            )}
            <ul
              ref={listRef}
              id={listId}
              role="listbox"
              tabIndex={-1}
              aria-label={aria['aria-label']}
              aria-activedescendant={visible[active] ? `${listId}-${active}` : undefined}
              className="max-h-72 overflow-y-auto p-1.5 outline-none"
            >
              {visible.length === 0 && <li className="px-3 py-6 text-center text-sm text-slate-400">No matches</li>}
              {visible.map((option, index) => {
                const isSelected = option.value === value
                const isActive = index === active
                return (
                  <li
                    key={option.value}
                    id={`${listId}-${index}`}
                    data-index={index}
                    role="option"
                    aria-selected={isSelected}
                    aria-disabled={option.disabled || undefined}
                    onPointerMove={() => !option.disabled && setActive(index)}
                    onClick={() => choose(option)}
                    className={cn(
                      'flex cursor-pointer items-center gap-3 rounded-xl px-3 py-2 text-sm transition-colors',
                      isActive && 'bg-slate-50',
                      isSelected && 'bg-brand-50/70',
                      option.disabled && 'cursor-not-allowed opacity-45',
                    )}
                  >
                    {option.icon && (
                      <span className={cn('flex size-8 shrink-0 items-center justify-center rounded-lg', isSelected ? 'bg-brand-100 text-brand-700' : 'bg-slate-100 text-slate-500')}>
                        <option.icon className="size-4" aria-hidden="true" />
                      </span>
                    )}
                    {option.dot && <span className={cn('size-2 shrink-0 rounded-full', option.dot)} aria-hidden="true" />}
                    <span className="min-w-0 flex-1">
                      <span className={cn('block truncate', isSelected ? 'font-semibold text-brand-800' : 'font-medium text-slate-700')}>{option.label}</span>
                      {option.description && <span className="block truncate text-xs text-slate-500">{option.description}</span>}
                    </span>
                    {option.count !== undefined && <span className="tabular text-xs font-medium text-slate-400">{option.count}</span>}
                    <Check className={cn('size-4 shrink-0 text-brand-700', !isSelected && 'invisible')} aria-hidden="true" />
                  </li>
                )
              })}
            </ul>
          </div>,
          container,
        )}
    </>
  )
}
