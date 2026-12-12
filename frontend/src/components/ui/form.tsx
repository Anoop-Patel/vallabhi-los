import { cloneElement, useId, type ComponentProps, type ReactElement, type ReactNode } from 'react'
import { cn } from '@/lib/cn'

const controlBase =
  'block w-full rounded-xl border-0 bg-white px-3.5 text-sm text-slate-900 shadow-xs ring-1 ring-inset ring-slate-200 ' +
  'placeholder:text-slate-400 transition-shadow hover:ring-slate-300 ' +
  'focus:outline-none focus:ring-2 focus:ring-brand-500 focus:shadow-[0_0_0_4px_var(--color-brand-100)] ' +
  'disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-500 ' +
  'aria-invalid:ring-rose-300 aria-invalid:focus:ring-rose-500 aria-invalid:focus:shadow-[0_0_0_4px_var(--color-rose-100)]'

export function Input({ className, ...props }: ComponentProps<'input'>) {
  return <input className={cn(controlBase, 'h-11', className)} {...props} />
}

export function Textarea({ className, rows = 3, ...props }: ComponentProps<'textarea'>) {
  return <textarea rows={rows} className={cn(controlBase, 'py-2.5', className)} {...props} />
}

export function Select({ className, children, ...props }: ComponentProps<'select'>) {
  return (
    <select className={cn(controlBase, 'h-11 cursor-pointer pr-9', className)} {...props}>
      {children}
    </select>
  )
}

/** Compact pill select for toolbars ("Current Financial Year ▾"). */
export function PillSelect({ className, children, ...props }: ComponentProps<'select'>) {
  return (
    <select
      className={cn(
        'h-9 cursor-pointer rounded-full border-0 bg-white pr-8 pl-3.5 text-[13px] font-medium text-slate-700 shadow-xs ring-1 ring-inset ring-slate-200',
        'hover:ring-slate-300 focus:outline-none focus:ring-2 focus:ring-brand-500',
        className,
      )}
      {...props}
    >
      {children}
    </select>
  )
}

/** Input with a fixed leading/trailing adornment, e.g. "₹" or "% p.a.". */
export function InputGroup({ prefix, suffix, children }: { prefix?: ReactNode; suffix?: ReactNode; children: ReactElement<{ className?: string }> }) {
  return (
    <div className="relative">
      {prefix && (
        <span className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3.5 text-sm font-medium text-slate-400">
          {prefix}
        </span>
      )}
      {cloneElement(children, { className: cn(children.props.className, prefix && 'pl-8', suffix && 'pr-16') })}
      {suffix && (
        <span className="pointer-events-none absolute inset-y-0 right-0 flex items-center pr-3.5 text-sm text-slate-400">
          {suffix}
        </span>
      )}
    </div>
  )
}

interface FieldProps {
  label: ReactNode
  error?: string
  hint?: ReactNode
  required?: boolean
  className?: string
  children: (control: { id: string; 'aria-invalid'?: true; 'aria-describedby'?: string }) => ReactNode
}

/** Accessible field: label ↔ control, error/hint ↔ aria-describedby. */
export function Field({ label, error, hint, required, className, children }: FieldProps) {
  const id = useId()
  const hintId = `${id}-hint`
  const errorId = `${id}-error`
  const describedBy = [error ? errorId : null, hint ? hintId : null].filter(Boolean).join(' ') || undefined

  return (
    <div className={cn('space-y-1.5', className)}>
      <label htmlFor={id} className="block text-[13px] font-medium text-slate-700">
        {label}
        {required && (
          <span className="ml-0.5 text-rose-500" aria-hidden="true">
            *
          </span>
        )}
      </label>
      {children({ id, 'aria-invalid': error ? true : undefined, 'aria-describedby': describedBy })}
      {error ? (
        <p id={errorId} className="flex items-center gap-1 text-xs font-medium text-rose-600">
          {error}
        </p>
      ) : hint ? (
        <p id={hintId} className="text-xs text-slate-500">
          {hint}
        </p>
      ) : null}
    </div>
  )
}

export function Checkbox({ className, ...props }: Omit<ComponentProps<'input'>, 'type'>) {
  return (
    <input
      type="checkbox"
      className={cn('size-4 cursor-pointer rounded border-slate-300 accent-brand-700 focus-visible:outline-2 focus-visible:outline-brand-600', className)}
      {...props}
    />
  )
}

/** iOS-style switch (button with role="switch"). */
export function Switch({ checked, onChange, disabled, label }: { checked: boolean; onChange: (next: boolean) => void; disabled?: boolean; label: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={cn(
        'relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600 disabled:opacity-50',
        checked ? 'bg-brand-600' : 'bg-slate-200',
      )}
    >
      <span className={cn('inline-block size-5 rounded-full bg-white shadow transition-transform', checked ? 'translate-x-5.5' : 'translate-x-0.5')} />
    </button>
  )
}
