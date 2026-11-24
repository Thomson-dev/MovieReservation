import {
  useId,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from 'react'
import { adminErrorClass, adminInputClass, adminLabelClass } from './adminStyles'

type FieldShellProps = {
  label: string
  error?: string
  hint?: string
  inputId: string
  // Shown on the right of the label, e.g. a character count.
  aside?: ReactNode
  children: ReactNode
}

function FieldShell({ label, error, hint, inputId, aside, children }: FieldShellProps) {
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-baseline justify-between gap-4">
        <label htmlFor={inputId} className={adminLabelClass}>
          {label}
        </label>
        {aside && <span className="font-mono text-[10px] tracking-[0.15em] text-muted">{aside}</span>}
      </div>
      {children}
      {error ? (
        <p id={`${inputId}-error`} className={adminErrorClass}>
          {error}
        </p>
      ) : (
        hint && <p className="text-xs text-muted">{hint}</p>
      )}
    </div>
  )
}

type AdminInputProps = InputHTMLAttributes<HTMLInputElement> & { label: string; error?: string; hint?: string }

export function AdminInput({ label, error, hint, id, className = '', ...props }: AdminInputProps) {
  const generatedId = useId()
  const inputId = id ?? generatedId
  return (
    <FieldShell label={label} error={error} hint={hint} inputId={inputId}>
      <input
        id={inputId}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${inputId}-error` : undefined}
        className={`${adminInputClass} ${className}`}
        {...props}
      />
    </FieldShell>
  )
}

type AdminSelectProps = SelectHTMLAttributes<HTMLSelectElement> & { label: string; error?: string; hint?: string }

export function AdminSelect({ label, error, hint, id, className = '', children, ...props }: AdminSelectProps) {
  const generatedId = useId()
  const inputId = id ?? generatedId
  return (
    <FieldShell label={label} error={error} hint={hint} inputId={inputId}>
      <div className="relative">
        <select
          id={inputId}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${inputId}-error` : undefined}
          className={`${adminInputClass} cursor-pointer appearance-none pr-10 ${className}`}
          {...props}
        >
          {children}
        </select>
        <svg
          className="pointer-events-none absolute inset-y-0 right-4 my-auto text-white"
          width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3"
          strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"
        >
          <path d="m6 9 6 6 6-6" />
        </svg>
      </div>
    </FieldShell>
  )
}

type AdminTextareaProps = TextareaHTMLAttributes<HTMLTextAreaElement> & {
  label: string
  error?: string
  hint?: string
  aside?: ReactNode
}

export function AdminTextarea({ label, error, hint, aside, id, className = '', ...props }: AdminTextareaProps) {
  const generatedId = useId()
  const inputId = id ?? generatedId
  return (
    <FieldShell label={label} error={error} hint={hint} aside={aside} inputId={inputId}>
      <textarea
        id={inputId}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${inputId}-error` : undefined}
        // Reuse the input look; min-h-28 beats the input's h-12, and the user can drag it taller.
        className={`${adminInputClass} min-h-28 resize-y py-3 leading-relaxed ${className}`}
        {...props}
      />
    </FieldShell>
  )
}
