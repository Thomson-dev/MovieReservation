import { useState, type ChangeEvent, type SubmitEvent } from 'react'
import { Link } from 'react-router'
import { ApiError, getErrorMessage } from '../../../lib/apiClient'
import { Button } from '../../../components/ui/Button'
import { FormAlert } from '../../../components/ui/FormAlert'
import { PasswordField } from '../../../components/ui/PasswordField'
import { TextField } from '../../../components/ui/TextField'
import type { RegisterRequest } from '../../../types/auth'
import { useAuth } from '../hooks/useAuth'

// confirmPassword exists only in the UI; it is never sent to the API.
type RegisterFormValues = RegisterRequest & { confirmPassword: string }
type FieldErrors = Partial<Record<keyof RegisterFormValues, string>>

const initialValues: RegisterFormValues = {
  firstName: '',
  lastName: '',
  email: '',
  password: '',
  confirmPassword: '',
}

export function RegisterForm() {
  const { register } = useAuth()
  const [values, setValues] = useState<RegisterFormValues>(initialValues)
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)

  function handleChange(event: ChangeEvent<HTMLInputElement>) {
    const { name, value } = event.target
    setValues((prev) => ({ ...prev, [name]: value }))
    // Clear that field's error as soon as the user starts fixing it.
    setFieldErrors((prev) => ({ ...prev, [name]: undefined }))
  }

  async function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    setFormError(null)

    // Check on the client first: no point making a request we know is wrong.
    if (values.password !== values.confirmPassword) {
      setFieldErrors({ confirmPassword: 'Passwords do not match.' })
      return
    }

    const request: RegisterRequest = {
      firstName: values.firstName.trim(),
      lastName: values.lastName.trim(),
      email: values.email.trim(),
      password: values.password,
    }

    setIsSubmitting(true)
    try {
      await register(request)
      // No navigate() here: once the user is set, <GuestOnly> redirects automatically.
    } catch (err) {
      setFormError(getErrorMessage(err))
      // Validation errors from ASP.NET come per field; show each under its input.
      if (err instanceof ApiError) {
        const next: FieldErrors = {}
        for (const [field, messages] of Object.entries(err.fieldErrors)) {
          if (field in initialValues) next[field as keyof FieldErrors] = messages[0]
        }
        setFieldErrors(next)
      }
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-5">
      {formError && <FormAlert message={formError} />}

      <div className="grid gap-5 sm:grid-cols-2 sm:gap-3">
        <TextField
          label="First Name"
          name="firstName"
          autoComplete="given-name"
          placeholder="First name"
          value={values.firstName}
          onChange={handleChange}
          error={fieldErrors.firstName}
          required
        />
        <TextField
          label="Last Name"
          name="lastName"
          autoComplete="family-name"
          placeholder="Last name"
          value={values.lastName}
          onChange={handleChange}
          error={fieldErrors.lastName}
          required
        />
      </div>
      <TextField
        label="Email Address"
        name="email"
        type="email"
        autoComplete="email"
        placeholder="Enter your email address"
        value={values.email}
        onChange={handleChange}
        error={fieldErrors.email}
        required
      />
      <PasswordField
        label="Password"
        name="password"
        autoComplete="new-password"
        placeholder="Enter your password"
        value={values.password}
        onChange={handleChange}
        error={fieldErrors.password}
        required
      />
      <PasswordField
        label="Confirm Password"
        name="confirmPassword"
        autoComplete="new-password"
        placeholder="Re-enter your password"
        value={values.confirmPassword}
        onChange={handleChange}
        error={fieldErrors.confirmPassword}
        required
      />

      <Button type="submit" className="mt-4" disabled={isSubmitting}>
        {isSubmitting ? 'Creating account…' : 'Create Account'}
      </Button>

      <p className="text-center text-sm text-muted">
        Already have an account?{' '}
        <Link to="/login" className="font-semibold text-accent hover:underline">
          Login
        </Link>
      </p>
    </form>
  )
}
