import { useState, type ChangeEvent, type SubmitEvent } from 'react'
import { Link } from 'react-router'
import { FormAlert } from '../../../components/ui/FormAlert'
import { ApiError, getErrorMessage } from '../../../lib/apiClient'
import { cinemaService } from '../../../services/cinemaService'
import type { Cinema, CreateCinemaRequest } from '../../../types/cinema'
import { AdminInput, AdminSelect } from '../components/AdminField'
import { primaryButtonClass, secondaryButtonClass } from '../components/adminStyles'
import { FormSection } from '../components/FormSection'
import { PageHeader } from '../components/PageHeader'

const CITIES = ['Lagos', 'Abuja', 'Port Harcourt', 'Ibadan', 'Kano', 'Enugu', 'Benin City', 'Kaduna', 'Abeokuta', 'Uyo']

const EMPTY_FORM: CreateCinemaRequest = { name: '', city: '', address: '' }

type FieldErrors = Partial<Record<keyof CreateCinemaRequest, string>>

// Limits match the VARCHAR sizes in scripts/002_create_cinemas_auditoriums_seats.sql.
// Checking here gives instant feedback; the database is still the final guard.
function validate(values: CreateCinemaRequest): FieldErrors {
  const errors: FieldErrors = {}
  const name = values.name.trim()
  const address = values.address.trim()

  if (!name) errors.name = 'Enter the venue name.'
  else if (name.length > 150) errors.name = 'Keep the name under 150 characters.'

  if (!values.city) errors.city = 'Choose a city.'

  if (!address) errors.address = 'Enter the street address.'
  else if (address.length > 255) errors.address = 'Keep the address under 255 characters.'

  return errors
}

export function NewVenuePage() {
  const [values, setValues] = useState<CreateCinemaRequest>(EMPTY_FORM)
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [created, setCreated] = useState<Cinema | null>(null)

  // The body we send. Trimmed so stray spaces never reach the database.
  const requestBody: CreateCinemaRequest = {
    name: values.name.trim(),
    city: values.city,
    address: values.address.trim(),
  }

  function handleChange(event: ChangeEvent<HTMLInputElement | HTMLSelectElement>) {
    const { name, value } = event.target
    setValues((prev) => ({ ...prev, [name]: value }))
    // Clear that field's error as soon as the user starts fixing it.
    setFieldErrors((prev) => ({ ...prev, [name]: undefined }))
  }

  function handleReset() {
    setValues(EMPTY_FORM)
    setFieldErrors({})
    setFormError(null)
    setCreated(null)
  }

  async function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    setFormError(null)

    const errors = validate(values)
    setFieldErrors(errors)
    if (Object.keys(errors).length > 0) return

    setIsSubmitting(true)
    try {
      const cinema = await cinemaService.create(requestBody)
      setCreated(cinema)
      setValues(EMPTY_FORM)
    } catch (err) {
      // 400 from ASP.NET validation carries per-field messages; show them next to the inputs.
      if (err instanceof ApiError && Object.keys(err.fieldErrors).length > 0) {
        const { name, city, address } = err.fieldErrors
        setFieldErrors({ name: name?.[0], city: city?.[0], address: address?.[0] })
      }
      setFormError(getErrorMessage(err))
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <>
      <PageHeader
        breadcrumb="VENUES / NEW"
        title="New venue"
        description="Register a physical cinema. Auditoriums and their seat grids come next."
      />

      {created && (
        <div role="status" className="mt-8 flex flex-col gap-4 rounded-md border border-success/40 bg-success/10 p-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="font-mono text-[11px] tracking-[0.2em] text-success">VENUE CREATED</p>
            <p className="mt-1 text-[15px]">
              <span className="font-semibold">{created.name}</span>
              <span className="text-muted"> · {created.city} · {created.address}</span>
            </p>
          </div>
          <Link
            to={`/admin/auditoriums/new?cinemaId=${created.id}`}
            className="shrink-0 text-sm font-semibold text-white underline underline-offset-4 hover:text-signal"
          >
            Add an auditorium →
          </Link>
        </div>
      )}

      {/* noValidate: we show our own messages instead of the browser's popups. */}
      <form onSubmit={handleSubmit} noValidate>
        <FormSection title="Identity" description="How the venue appears to moviegoers.">
          <AdminInput
            label="Venue name"
            name="name"
            placeholder="Silverbird Ikeja"
            autoComplete="off"
            maxLength={150}
            value={values.name}
            onChange={handleChange}
            error={fieldErrors.name}
          />
        </FormSection>

        <FormSection title="Location" description="Used for the city filter and directions.">
          <div className="grid gap-5 sm:grid-cols-2">
            <AdminSelect label="City" name="city" value={values.city} onChange={handleChange} error={fieldErrors.city}>
              <option value="" disabled>
                Select a city
              </option>
              {CITIES.map((city) => (
                <option key={city} value={city}>
                  {city}
                </option>
              ))}
            </AdminSelect>
            <AdminInput
              label="Street address"
              name="address"
              placeholder="Obafemi Awolowo Way, Ikeja"
              autoComplete="street-address"
              maxLength={255}
              value={values.address}
              onChange={handleChange}
              error={fieldErrors.address}
            />
          </div>
        </FormSection>

        {formError && (
          <div className="mt-8">
            <FormAlert message={formError} />
          </div>
        )}

        <div className="flex justify-end gap-3 py-8">
          <button type="button" onClick={handleReset} disabled={isSubmitting} className={secondaryButtonClass}>
            Reset
          </button>
          <button type="submit" disabled={isSubmitting} className={primaryButtonClass}>
            {isSubmitting ? 'Creating…' : 'Create venue'}
          </button>
        </div>
      </form>
    </>
  )
}
