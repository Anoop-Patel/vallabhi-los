import type { ReactNode } from 'react'
import { CheckCircle2, FileSearch, IndianRupee, Scale, ShieldCheck } from 'lucide-react'
import { Logo } from '@/components/layout/logo'

const YEAR = new Date().getFullYear()

const HIGHLIGHTS = [
  'Apply online in minutes and track every step',
  'Role-based review by operations and credit teams',
  'Full audit trail on every decision',
]

/** Decorative product preview: not data, just a glimpse of the workspace. */
function PreviewCards() {
  return (
    <div className="relative mt-10 grid max-w-md grid-cols-2 gap-3" aria-hidden="true">
      <div className="rounded-2xl bg-white/10 p-4 ring-1 ring-white/15 backdrop-blur">
        <span className="flex size-8 items-center justify-center rounded-lg bg-white/15 text-brand-100">
          <IndianRupee className="size-4" />
        </span>
        <p className="mt-3 text-[10px] font-semibold tracking-[0.08em] text-brand-200 uppercase">Sanctioned</p>
        <p className="text-xl font-semibold text-white">₹1.2 Cr</p>
      </div>
      <div className="rounded-2xl bg-white/10 p-4 ring-1 ring-white/15 backdrop-blur">
        <span className="flex size-8 items-center justify-center rounded-lg bg-white/15 text-brand-100">
          <ShieldCheck className="size-4" />
        </span>
        <p className="mt-3 text-[10px] font-semibold tracking-[0.08em] text-brand-200 uppercase">Approval rate</p>
        <p className="text-xl font-semibold text-white">72.4%</p>
      </div>
      <div className="col-span-2 flex items-center gap-3 rounded-2xl bg-white p-3.5 shadow-xl">
        <span className="flex size-9 items-center justify-center rounded-xl bg-brand-50 text-brand-700">
          <FileSearch className="size-4" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-slate-900">VC-2026-000112</p>
          <p className="text-xs text-slate-500">Forwarded to credit · 2h ago</p>
        </div>
        <span className="inline-flex items-center gap-1 rounded-full bg-violet-50 px-2 py-1 text-[11px] font-medium text-violet-700">
          <Scale className="size-3" /> Credit review
        </span>
      </div>
    </div>
  )
}

export function AuthLayout({ title, subtitle, children }: { title: string; subtitle: ReactNode; children: ReactNode }) {
  return (
    <div className="grid min-h-dvh lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
      <aside className="relative hidden overflow-hidden bg-brand-900 lg:flex lg:flex-col lg:justify-between lg:p-12">
        <div className="pointer-events-none absolute -top-32 -left-24 size-[28rem] rounded-full bg-brand-600/40 blur-3xl" aria-hidden="true" />
        <div className="pointer-events-none absolute -right-20 -bottom-40 size-[26rem] rounded-full bg-brand-400/25 blur-3xl" aria-hidden="true" />
        <div className="relative">
          <Logo inverted />
        </div>
        <div className="relative max-w-lg">
          <span className="inline-flex rounded-full bg-white/10 px-3 py-1 text-[11px] font-semibold tracking-[0.08em] text-brand-100 uppercase ring-1 ring-white/15">
            Loan origination system
          </span>
          <h2 className="mt-5 text-4xl leading-tight font-semibold tracking-tight text-white">From application to disbursement, in one place.</h2>
          <ul className="mt-8 space-y-3.5">
            {HIGHLIGHTS.map((text) => (
              <li key={text} className="flex items-start gap-3 text-brand-50/90">
                <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-brand-300" aria-hidden="true" />
                {text}
              </li>
            ))}
          </ul>
          <PreviewCards />
        </div>
        <p className="relative text-xs text-brand-300">© {YEAR} Vallabhi Capital · NBFC</p>
      </aside>

      <main className="app-canvas flex items-center justify-center px-4 py-10 sm:px-8">
        <div className="w-full max-w-lg rounded-3xl border border-slate-200/80 bg-white p-6 shadow-card sm:p-10">
          <div className="mb-8 lg:hidden">
            <Logo />
          </div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">{title}</h1>
          <p className="mt-1.5 text-sm text-slate-500">{subtitle}</p>
          <div className="mt-8">{children}</div>
        </div>
      </main>
    </div>
  )
}
