import { Suspense, useState } from 'react'
import { NavLink, Outlet, useNavigate } from 'react-router'
import { Database, LogOut, Menu, RotateCcw, X } from 'lucide-react'
import { toast } from 'sonner'
import { useQueryClient } from '@tanstack/react-query'
import { env } from '@/config/env'
import { ROLE_LABEL } from '@/constants/display'
import { useCurrentUser, useAuth } from '@/features/auth/use-auth'
import { cn } from '@/lib/cn'
import { initials } from '@/lib/format'
import { FullPageSpinner } from '@/components/ui/spinner'
import { Logo } from './logo'
import { NAV_ITEMS } from './nav'

export function AppShell() {
  const [mobileOpen, setMobileOpen] = useState(false)

  return (
    <div className="min-h-dvh lg:pl-64">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-lg focus:bg-white focus:px-3 focus:py-2 focus:shadow">
        Skip to content
      </a>

      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 hidden w-64 flex-col border-r border-slate-200 bg-white lg:flex">
        <SidebarContent />
      </aside>

      {/* Mobile top bar + drawer */}
      <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-slate-200 bg-white/90 px-4 backdrop-blur lg:hidden">
        <Logo />
        <button
          type="button"
          onClick={() => setMobileOpen(true)}
          className="rounded-lg p-2 text-slate-600 hover:bg-slate-100"
          aria-label="Open navigation"
        >
          <Menu className="size-5" />
        </button>
      </header>
      {mobileOpen && (
        <div className="fixed inset-0 z-40 lg:hidden" role="dialog" aria-modal="true" aria-label="Navigation">
          <div className="absolute inset-0 bg-slate-900/40 animate-fade-in" onClick={() => setMobileOpen(false)} />
          <aside className="absolute inset-y-0 left-0 flex w-72 flex-col bg-white shadow-xl animate-slide-up">
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              className="absolute top-3 right-3 rounded-lg p-2 text-slate-500 hover:bg-slate-100"
              aria-label="Close navigation"
            >
              <X className="size-5" />
            </button>
            <SidebarContent onNavigate={() => setMobileOpen(false)} />
          </aside>
        </div>
      )}

      <main id="main" className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
        <Suspense fallback={<FullPageSpinner />}>
          <Outlet />
        </Suspense>
      </main>
    </div>
  )
}

function SidebarContent({ onNavigate }: { onNavigate?: () => void }) {
  const user = useCurrentUser()
  const { signOut } = useAuth()
  const navigate = useNavigate()
  const items = NAV_ITEMS.filter((item) => item.roles.includes(user.role))

  return (
    <>
      <div className="flex h-16 shrink-0 items-center border-b border-slate-100 px-5">
        <Logo />
      </div>

      <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4" aria-label="Main">
        {items.map((item) => (
          <NavLink
            key={`${item.to}-${item.label}`}
            to={item.to}
            end={item.end}
            onClick={onNavigate}
            className={({ isActive }) =>
              cn(
                'flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors',
                isActive ? 'bg-brand-50 text-brand-800' : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900',
              )
            }
          >
            {({ isActive }) => (
              <>
                <item.icon className={cn('size-5', isActive ? 'text-brand-700' : 'text-slate-400')} aria-hidden="true" />
                {item.label}
              </>
            )}
          </NavLink>
        ))}
      </nav>

      {env.useMocks && <MockDataPanel />}

      <div className="border-t border-slate-100 p-3">
        <div className="flex items-center gap-3 rounded-lg px-2 py-2">
          <div className="flex size-9 shrink-0 items-center justify-center rounded-full bg-brand-100 text-sm font-semibold text-brand-800" aria-hidden="true">
            {initials(user.name)}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium text-slate-900">{user.name}</p>
            <p className="truncate text-xs text-slate-500">{ROLE_LABEL[user.role]}</p>
          </div>
          <button
            type="button"
            onClick={() => {
              signOut()
              navigate('/login', { replace: true })
            }}
            className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            aria-label="Sign out"
            title="Sign out"
          >
            <LogOut className="size-4" />
          </button>
        </div>
      </div>
    </>
  )
}

/** Visible only in mock mode: makes it obvious the data is simulated, and lets reviewers reset it. */
function MockDataPanel() {
  const queryClient = useQueryClient()
  return (
    <div className="mx-3 mb-3 rounded-lg border border-dashed border-amber-300 bg-amber-50/70 p-3 text-xs text-amber-900">
      <p className="flex items-center gap-1.5 font-semibold">
        <Database className="size-3.5" aria-hidden="true" /> Demo mode
      </p>
      <p className="mt-1 text-amber-800/90">Data is simulated in your browser. Changes persist until reset.</p>
      <button
        type="button"
        onClick={async () => {
          const { resetDb } = await import('@/mocks/browser')
          resetDb()
          await queryClient.invalidateQueries()
          toast.success('Demo data has been reset')
        }}
        className="mt-2 inline-flex items-center gap-1 font-medium text-amber-900 underline-offset-2 hover:underline"
      >
        <RotateCcw className="size-3" aria-hidden="true" /> Reset demo data
      </button>
    </div>
  )
}
