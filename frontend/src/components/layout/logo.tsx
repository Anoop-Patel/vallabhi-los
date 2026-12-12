import { Link } from 'react-router'
import { cn } from '@/lib/cn'

export function LogoMark({ className, inverted = false }: { className?: string; inverted?: boolean }) {
  return (
    <svg viewBox="0 0 32 32" className={cn('size-9 shrink-0', className)} aria-hidden="true">
      <rect width="32" height="32" rx="9" fill={inverted ? '#fff' : 'var(--color-brand-700)'} />
      <path d="M9 22V10h3v9.5h7V22H9z" fill={inverted ? 'var(--color-brand-700)' : '#fff'} />
      <circle cx="22" cy="11" r="2.5" fill="var(--color-brand-300)" />
    </svg>
  )
}

export function Logo({ inverted = false, collapsed = false }: { inverted?: boolean; collapsed?: boolean }) {
  return (
    <Link to="/" className="flex items-center gap-2.5 rounded-xl focus-visible:outline-2 focus-visible:outline-brand-600" aria-label="LoanFlow home">
      <LogoMark inverted={inverted} />
      {!collapsed && (
        <span className="leading-tight">
          <span className={cn('block text-[15px] font-semibold tracking-tight', inverted ? 'text-white' : 'text-slate-900')}>LoanFlow</span>
          <span className={cn('block text-[11px] font-medium', inverted ? 'text-brand-200' : 'text-slate-500')}>Vallabhi Capital</span>
        </span>
      )}
    </Link>
  )
}
