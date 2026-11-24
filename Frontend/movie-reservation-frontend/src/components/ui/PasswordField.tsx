import { useId, useState, type InputHTMLAttributes } from 'react'
import { fieldErrorClass, fieldInputClass, fieldLabelClass } from './fieldStyles'

type PasswordFieldProps = Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> & {
  label: string
  error?: string
}

export function PasswordField({ label, error, id, className = '', ...inputProps }: PasswordFieldProps) {
  const generatedId = useId()
  const inputId = id ?? generatedId
  const errorId = `${inputId}-error`
  const [isVisible, setIsVisible] = useState(false)

  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={inputId} className={fieldLabelClass}>
        {label}
      </label>
      <div className="relative">
        <input
          id={inputId}
          type={isVisible ? 'text' : 'password'}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? errorId : undefined}
          className={`${fieldInputClass} pr-12 ${className}`}
          {...inputProps}
        />
        <button
          // type="button" matters: inside a <form>, a button defaults to type="submit",
          // so clicking the eye would submit the form.
          type="button"
          onClick={() => setIsVisible((v) => !v)}
          aria-label={isVisible ? 'Hide password' : 'Show password'}
          aria-pressed={isVisible}
          className="absolute inset-y-0 right-3 my-auto flex size-8 items-center justify-center rounded-full text-muted transition hover:text-white focus-visible:outline-2 focus-visible:outline-accent"
        >
          {isVisible ? <EyeIcon /> : <EyeOffIcon />}
        </button>
      </div>
      {error && (
        <p id={errorId} className={fieldErrorClass}>
          {error}
        </p>
      )}
    </div>
  )
}

function EyeIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  )
}

function EyeOffIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M2 12s3.5-7 10-7c1.9 0 3.5.6 4.9 1.4M22 12s-3.5 7-10 7c-1.9 0-3.5-.6-4.9-1.4" />
      <path d="M9.9 14.1a3 3 0 0 1 4.2-4.2" />
      <path d="m3 3 18 18" />
    </svg>
  )
}
