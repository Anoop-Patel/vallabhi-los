import { Suspense, useCallback, useEffect, useMemo, useState } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate, useParams } from 'react-router'
import { ChevronRight, Database, LogOut, Menu, PanelLeftClose, PanelLeftOpen, RotateCcw, Search, X } from 'lucide-react'
import { toast } from 'sonner'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { env } from '@/config/env'
import { ROLE_LABEL } from '@/constants/display'
import { useCurrentUser, useAuth } from '@/features/auth/use-auth'
import { applicationKeys } from '@/features/applications/queries'
import { applicationsApi } from '@/features/applications/api'
import { cn } from '@/lib/cn'
import { FullPageSpinner } from '@/components/ui/spinner'
import { Avatar } from '@/components/ui/avatar'
import { Kbd } from '@/components/ui/badge'
import { MenuItem, Popover } from '@/components/ui/menu'
import { Logo } from './logo'
import { NAV_ITEMS } from './nav'
import { CommandPalette } from './command-palette'
import { CommandPaletteContext } from './command-palette-context'

const SIDEBAR_KEY = 'loanflow.sidebar.collapsed'

export function AppShell() {
  const [mobileOpen, setMobileOpen] = useState(false)
  const [collapsed, setCollapsed] = useState(() => localStorage.getItem(SIDEBAR_KEY) === '1')
  const [paletteOpen, setPaletteOpen] = useState(false)
  const openPalette = useCallback(() => setPaletteOpen(true), [])
  const paletteContext = useMemo(() => ({ open: openPalette }), [openPalette])

  const toggleCollapsed = () =>
    setCollapsed((value) => {
      localStorage.setItem(SIDEBAR_KEY, value ? '0' : '1')
      return !value
    })

  // Global Ctrl/⌘ + K
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setPaletteOpen(true)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  return (
    <CommandPaletteContext.Provider value={paletteContext}>
      <div className={cn('app-canvas min-h-dvh transition-[padding] duration-200', collapsed ? 'lg:pl-[76px]' : 'lg:pl-64')}>
        <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-lg focus:bg-white focus:px-3 focus:py-2 focus:shadow">
          Skip to content
        </a>

        {/* Desktop sidebar */}
        <aside
          className={cn(
            'fixed inset-y-0 left-0 z-30 hidden flex-col border-r border-slate-200/80 bg-white/95 backdrop-blur transition-[width] duration-200 lg:flex',
            collapsed ? 'w-[76px]' : 'w-64',
          )}
        >
          <SidebarContent collapsed={collapsed} />
        </aside>

        {/* Mobile drawer */}
        {mobileOpen && (
          <div className="fixed inset-0 z-40 lg:hidden" role="dialog" aria-modal="true" aria-label="Navigation">
            <div className="absolute inset-0 animate-fade-in bg-slate-900/40" onClick={() => setMobileOpen(false)} />
            <aside className="absolute inset-y-0 left-0 flex w-72 animate-slide-up flex-col bg-white shadow-xl">
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                className="absolute top-4 right-3 rounded-lg p-2 text-slate-500 hover:bg-slate-100"
                aria-label="Close navigation"
              >
                <X className="size-5" />
              </button>
              <SidebarContent onNavigate={() => setMobileOpen(false)} />
            </aside>
          </div>
        )}

        <TopBar collapsed={collapsed} onToggleCollapsed={toggleCollapsed} onOpenMobile={() => setMobileOpen(true)} onOpenPalette={openPalette} />

        <main id="main" className="w-full px-4 pt-5 pb-10 sm:px-6 lg:px-8 lg:pt-6">
          <Suspense fallback={<FullPageSpinner />}>
            <Outlet />
          </Suspense>
        </main>
      </div>
      <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} />
    </CommandPaletteContext.Provider>
  )
}

function TopBar({
  collapsed,
  onToggleCollapsed,
  onOpenMobile,
  onOpenPalette,
}: {
  collapsed: boolean
  onToggleCollapsed: () => void
  onOpenMobile: () => void
  onOpenPalette: () => void
}) {
  return (
    <header className="sticky top-0 z-20 flex h-16 items-center gap-3 border-b border-slate-200/70 bg-white/75 px-4 backdrop-blur-md sm:px-6 lg:px-8">
      <button type="button" onClick={onOpenMobile} className="rounded-xl p-2 text-slate-600 hover:bg-slate-100 lg:hidden" aria-label="Open navigation">
        <Menu className="size-5" />
      </button>
      <div className="lg:hidden">
        <Logo collapsed />
      </div>
      <button
        type="button"
        onClick={onToggleCollapsed}
        className="hidden rounded-xl p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-800 lg:inline-flex"
        aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
      >
        {collapsed ? <PanelLeftOpen className="size-5" /> : <PanelLeftClose className="size-5" />}
      </button>
      <Breadcrumbs />

      <div className="ml-auto flex items-center gap-2">
        <button
          type="button"
          onClick={onOpenPalette}
          className="group flex h-10 items-center gap-2.5 rounded-full bg-white pr-2 pl-3.5 text-sm text-slate-400 shadow-xs ring-1 ring-slate-200 transition hover:text-slate-600 hover:ring-slate-300 sm:w-64 xl:w-80"
          aria-label="Search and jump (Ctrl+K)"
        >
          <Search className="size-4" aria-hidden="true" />
          <span className="hidden flex-1 text-left sm:block">Search or jump to…</span>
          <span className="hidden items-center gap-1 sm:flex">
            <Kbd>Ctrl</Kbd>
            <Kbd>K</Kbd>
          </span>
        </button>
        <UserMenu />
      </div>
    </header>
  )
}

const SECTION_LABELS: Record<string, string> = {
  dashboard: 'Dashboard',
  applications: 'Applications',
  users: 'Team & access',
  new: 'New application',
}

function Breadcrumbs() {
  const { pathname } = useLocation()
  const { id } = useParams()
  const user = useCurrentUser()
  // Reads the detail page's cached query (no extra request) so the crumb shows the application number.
  const { data: detail } = useQuery({
    queryKey: applicationKeys.detail(id ?? ''),
    queryFn: () => applicationsApi.get(id ?? ''),
    enabled: false,
  })

  const parts = pathname.split('/').filter(Boolean)
  const crumbs = parts.map((part, index) => {
    const to = `/${parts.slice(0, index + 1).join('/')}`
    let label = SECTION_LABELS[part] ?? part
    if (part === 'applications' && user.role === 'CUSTOMER') label = 'My applications'
    if (id && part === id) label = detail?.applicationNo ?? 'Application'
    return { to, label }
  })

  return (
    <nav aria-label="Breadcrumb" className="hidden min-w-0 md:block">
      <ol className="flex items-center gap-1.5 text-sm">
        <li className="text-slate-400">Workspace</li>
        {crumbs.map((crumb, index) => {
          const last = index === crumbs.length - 1
          return (
            <li key={crumb.to} className="flex min-w-0 items-center gap-1.5">
              <ChevronRight className="size-3.5 shrink-0 text-slate-300" aria-hidden="true" />
              {last ? (
                <span aria-current="page" className="truncate font-medium text-slate-900">
                  {crumb.label}
                </span>
              ) : (
                <Link to={crumb.to} className="truncate text-slate-500 hover:text-slate-900">
                  {crumb.label}
                </Link>
              )}
            </li>
          )
        })}
      </ol>
    </nav>
  )
}

function UserMenu() {
  const user = useCurrentUser()
  const { signOut } = useAuth()
  const navigate = useNavigate()
  return (
    <Popover
      label="Account"
      width="w-64"
      trigger={(props) => (
        <button {...props} type="button" className="flex items-center gap-2 rounded-full p-1 pr-1 transition hover:bg-slate-100 sm:pr-3" aria-label="Account menu">
          <Avatar name={user.name} size="sm" />
          <span className="hidden text-left leading-tight sm:block">
            <span className="block max-w-32 truncate text-[13px] font-semibold text-slate-800">{user.name}</span>
            <span className="block text-[11px] text-slate-500">{ROLE_LABEL[user.role]}</span>
          </span>
        </button>
      )}
    >
      {(close) => (
        <>
          <div className="flex items-center gap-3 rounded-xl bg-slate-50 p-3">
            <Avatar name={user.name} />
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-slate-900">{user.name}</p>
              <p className="truncate text-xs text-slate-500">{user.email}</p>
            </div>
          </div>
          <div className="mt-1.5">
            <MenuItem
              danger
              icon={<LogOut className="size-4" />}
              onClick={() => {
                close()
                signOut()
                navigate('/login', { replace: true })
              }}
            >
              Sign out
            </MenuItem>
          </div>
        </>
      )}
    </Popover>
  )
}

function SidebarContent({ onNavigate, collapsed = false }: { onNavigate?: () => void; collapsed?: boolean }) {
  const user = useCurrentUser()
  const items = NAV_ITEMS.filter((item) => item.roles.includes(user.role))

  return (
    <>
      <div className={cn('flex h-16 shrink-0 items-center', collapsed ? 'justify-center' : 'px-5')}>
        <Logo collapsed={collapsed} />
      </div>

      <nav className={cn('flex-1 overflow-y-auto py-4', collapsed ? 'px-3' : 'px-3')} aria-label="Main">
        {!collapsed && <p className="mb-2 px-3 text-[11px] font-semibold tracking-[0.08em] text-slate-400 uppercase">Workspace</p>}
        <ul className="space-y-1">
          {items.map((item) => (
            <li key={`${item.to}-${item.label}`}>
              <NavLink
                to={item.to}
                end={item.end}
                onClick={onNavigate}
                title={collapsed ? item.label : undefined}
                className={({ isActive }) =>
                  cn(
                    'group relative flex items-center gap-3 rounded-xl text-sm font-medium transition-all',
                    collapsed ? 'size-12 justify-center' : 'px-3 py-2.5',
                    isActive ? 'bg-brand-50 text-brand-800 ring-1 ring-inset ring-brand-100' : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900',
                  )
                }
              >
                {({ isActive }) => (
                  <>
                    {isActive && !collapsed && <span className="absolute top-2 bottom-2 left-0 w-1 rounded-r-full bg-brand-600" aria-hidden="true" />}
                    <item.icon className={cn('size-5 shrink-0', isActive ? 'text-brand-700' : 'text-slate-400 group-hover:text-slate-600')} aria-hidden="true" />
                    <span className={cn(collapsed && 'sr-only')}>{item.label}</span>
                  </>
                )}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>

      {env.useMocks && <MockDataPanel collapsed={collapsed} />}

      <div className={cn('border-t border-slate-100 p-3', collapsed && 'flex justify-center')}>
        <div className={cn('flex items-center gap-3 rounded-xl', !collapsed && 'bg-slate-50 p-2.5')}>
          <Avatar name={user.name} />
          {!collapsed && (
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold text-slate-900">{user.name}</p>
              <p className="truncate text-xs text-slate-500">{ROLE_LABEL[user.role]}</p>
            </div>
          )}
        </div>
      </div>
    </>
  )
}

/** Visible only in mock mode: makes it obvious the data is simulated, and lets reviewers reset it. */
function MockDataPanel({ collapsed }: { collapsed: boolean }) {
  const queryClient = useQueryClient()
  const reset = async () => {
    const { resetDb } = await import('@/mocks/browser')
    resetDb()
    await queryClient.invalidateQueries()
    toast.success('Demo data has been reset')
  }
  if (collapsed) {
    return (
      <div className="flex justify-center pb-3">
        <button type="button" onClick={reset} className="rounded-xl bg-amber-50 p-3 text-amber-700 ring-1 ring-amber-200 hover:bg-amber-100" title="Demo mode: reset demo data" aria-label="Reset demo data">
          <Database className="size-4" />
        </button>
      </div>
    )
  }
  return (
    <div className="mx-3 mb-3 rounded-2xl border border-dashed border-amber-300 bg-amber-50/70 p-3 text-xs text-amber-900">
      <p className="flex items-center gap-1.5 font-semibold">
        <Database className="size-3.5" aria-hidden="true" /> Demo mode
      </p>
      <p className="mt-1 text-amber-800/90">Data is simulated in your browser. Changes persist until reset.</p>
      <button type="button" onClick={reset} className="mt-2 inline-flex items-center gap-1 font-medium text-amber-900 underline-offset-2 hover:underline">
        <RotateCcw className="size-3" aria-hidden="true" /> Reset demo data
      </button>
    </div>
  )
}
