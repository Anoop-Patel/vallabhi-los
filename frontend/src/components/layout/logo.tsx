import { Link } from 'react-router'

export function Logo({ inverted = false }: { inverted?: boolean }) {
  return (
    <Link to="/" className="flex items-center gap-2.5" aria-label="LoanFlow home">
      <svg viewBox="0 0 32 32" className="size-8" aria-hidden="true">
        <rect width="32" height="32" rx="8" fill={inverted ? '#fff' : '#1e2fae'} />
        <path d="M9 22V10h3v9.5h7V22H9z" fill={inverted ? '#1e2fae' : '#fff'} />
        <circle cx="22" cy="11" r="2.5" fill="#34d399" />
      </svg>
      <span className="leading-tight">
        <span className={inverted ? 'block text-base font-semibold text-white' : 'block text-base font-semibold text-slate-900'}>
          LoanFlow
        </span>
        <span className={inverted ? 'block text-[11px] text-brand-200' : 'block text-[11px] text-slate-500'}>
          Vallabhi Capital
        </span>
      </span>
    </Link>
  )
}
