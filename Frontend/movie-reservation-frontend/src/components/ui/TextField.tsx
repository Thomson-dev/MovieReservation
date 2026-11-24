import { useId, type InputHTMLAttributes } from 'react'
import { fieldErrorClass, fieldInputClass, fieldLabelClass } from './fieldStyles'

type TextFieldProps = InputHTMLAttributes<HTMLInputElement> & {
  label: string
  error?: string
}

export function TextField({ label, error, id, className = '', ...inputProps }: TextFieldProps) {
  // useId gives each input a unique id so <label htmlFor> links to it.
  // Clicking the label then focuses the input, and screen readers announce the label.
  const generatedId = useId()
  const inputId = id ?? generatedId
  const errorId = `${inputId}-error`

  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={inputId} className={fieldLabelClass}>
        {label}
      </label>
      <input
        id={inputId}
        // aria-describedby makes screen readers read the error when the input is focused.
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? errorId : undefined}
        className={`${fieldInputClass} ${className}`}
        {...inputProps}
      />
      {error && (
        <p id={errorId} className={fieldErrorClass}>
          {error}
        </p>
      )}
    </div>
  )
}
