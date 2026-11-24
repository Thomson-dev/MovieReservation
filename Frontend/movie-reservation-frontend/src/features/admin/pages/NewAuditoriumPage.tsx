import { useEffect, useState, type ChangeEvent, type SubmitEvent } from 'react'
import { useSearchParams } from 'react-router'
import { FormAlert } from '../../../components/ui/FormAlert'
import { getErrorMessage } from '../../../lib/apiClient'
import { cinemaService } from '../../../services/cinemaService'
import type { Auditorium, Cinema, CreateAuditoriumRequest } from '../../../types/cinema'
import { AdminInput, AdminSelect } from '../components/AdminField'
import { primaryButtonClass, secondaryButtonClass } from '../components/adminStyles'
import { FormSection } from '../components/FormSection'
import { PageHeader } from '../components/PageHeader'

// Inputs hold strings (what the user typed); we convert to numbers when building the request.
type FormValues = { cinemaId: string; name: string; totalRows: string; seatsPerRow: string; vipRows: string }
type FieldErrors = Partial<Record<keyof FormValues, string>>

const EMPTY_FORM: FormValues = { cinemaId: '', name: '', totalRows: '10', seatsPerRow: '14', vipRows: '2' }

// Same rules as CinemaService.CreateAuditoriumAsync, so most mistakes never reach the server.
function validate(values: FormValues): FieldErrors {
  const errors: FieldErrors = {}
  const rows = Number(values.totalRows)
  const perRow = Number(values.seatsPerRow)
  const vip = Number(values.vipRows)

  if (!values.cinemaId) errors.cinemaId = 'Choose the venue this auditorium belongs to.'
  if (!values.name.trim()) errors.name = 'Enter the auditorium name.'
  else if (values.name.trim().length > 100) errors.name = 'Keep the name under 100 characters.'
  if (!Number.isInteger(rows) || rows < 1 || rows > 26) errors.totalRows = 'Rows must be a whole number from 1 to 26 (A–Z).'
  if (!Number.isInteger(perRow) || perRow < 1 || perRow > 50) errors.seatsPerRow = 'Seats per row must be from 1 to 50.'
  if (!Number.isInteger(vip) || vip < 0) errors.vipRows = 'VIP rows must be 0 or more.'
  else if (!errors.totalRows && vip > rows) errors.vipRows = 'VIP rows cannot exceed total rows.'
  return errors
}

export function NewAuditoriumPage() {
  const [searchParams] = useSearchParams()
  const [values, setValues] = useState<FormValues>(() => ({ ...EMPTY_FORM, cinemaId: searchParams.get('cinemaId') ?? '' }))
  const [cinemas, setCinemas] = useState<Cinema[]>([])
  const [cinemasError, setCinemasError] = useState<string | null>(null)
  const [isLoadingCinemas, setIsLoadingCinemas] = useState(true)
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [created, setCreated] = useState<Auditorium | null>(null)

  // Load venues for the dropdown. AbortController cancels the request if the page unmounts first.
  useEffect(() => {
    const controller = new AbortController()
    cinemaService
      .getAll(controller.signal)
      .then(setCinemas)
      .catch((err) => {
        if (err instanceof DOMException && err.name === 'AbortError') return
        setCinemasError(getErrorMessage(err))
      })
      .finally(() => setIsLoadingCinemas(false))
    return () => controller.abort()
  }, [])

  const requestBody: CreateAuditoriumRequest = {
    name: values.name.trim(),
    totalRows: Number(values.totalRows) || 0,
    seatsPerRow: Number(values.seatsPerRow) || 0,
    vipRows: Number(values.vipRows) || 0,
  }

  function handleChange(event: ChangeEvent<HTMLInputElement | HTMLSelectElement>) {
    const { name, value } = event.target
    setValues((prev) => ({ ...prev, [name]: value }))
    setFieldErrors((prev) => ({ ...prev, [name]: undefined }))
  }

  function handleReset() {
    setValues({ ...EMPTY_FORM, cinemaId: values.cinemaId })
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
      const auditorium = await cinemaService.createAuditorium(values.cinemaId, requestBody)
      setCreated(auditorium)
      setValues((prev) => ({ ...prev, name: '' }))
    } catch (err) {
      setFormError(getErrorMessage(err))
    } finally {
      setIsSubmitting(false)
    }
  }

  const gridIsValid = !hasSeatingErrors(values)

  return (
    <>
      <PageHeader
        breadcrumb="VENUES / AUDITORIUMS / NEW"
        title="Add auditorium"
        description="Define a screen and its seat grid. Seats are generated automatically, row A nearest the screen."
      />

      {created && (
        <div role="status" className="mt-8 rounded-md border border-success/40 bg-success/10 p-5">
          <p className="font-mono text-[11px] tracking-[0.2em] text-success">AUDITORIUM CREATED</p>
          <p className="mt-1 text-[15px]">
            <span className="font-semibold">{created.name}</span>
            <span className="text-muted"> · {created.totalSeats} seats generated</span>
          </p>
        </div>
      )}

      <form onSubmit={handleSubmit} noValidate>
        <FormSection title="Venue" description="Which cinema this screen is in.">
          <AdminSelect
            label="Cinema"
            name="cinemaId"
            value={values.cinemaId}
            onChange={handleChange}
            disabled={isLoadingCinemas}
            error={fieldErrors.cinemaId ?? cinemasError ?? undefined}
            hint={!isLoadingCinemas && cinemas.length === 0 ? 'No venues yet. Create one first.' : undefined}
          >
            <option value="" disabled>
              {isLoadingCinemas ? 'Loading venues…' : 'Select a venue'}
            </option>
            {cinemas.map((cinema) => (
              <option key={cinema.id} value={cinema.id}>
                {cinema.name} — {cinema.city}
              </option>
            ))}
          </AdminSelect>
        </FormSection>

        <FormSection title="Identity" description="How the screen is labelled on tickets.">
          <AdminInput
            label="Auditorium name"
            name="name"
            placeholder="Screen 1 - IMAX"
            autoComplete="off"
            maxLength={100}
            value={values.name}
            onChange={handleChange}
            error={fieldErrors.name}
          />
        </FormSection>

        <FormSection title="Seating" description="Rows run A–Z. VIP rows are the back rows.">
          <div className="grid gap-5 sm:grid-cols-3">
            <AdminInput label="Rows" name="totalRows" type="number" inputMode="numeric" min={1} max={26}
              value={values.totalRows} onChange={handleChange} error={fieldErrors.totalRows} />
            <AdminInput label="Seats per row" name="seatsPerRow" type="number" inputMode="numeric" min={1} max={50}
              value={values.seatsPerRow} onChange={handleChange} error={fieldErrors.seatsPerRow} />
            <AdminInput label="VIP rows" name="vipRows" type="number" inputMode="numeric" min={0}
              value={values.vipRows} onChange={handleChange} error={fieldErrors.vipRows} />
          </div>
          <div className="mt-6">
            {gridIsValid ? (
              <SeatGridPreview rows={requestBody.totalRows} seatsPerRow={requestBody.seatsPerRow} vipRows={requestBody.vipRows} />
            ) : (
              <p className="rounded-md border border-dashed border-field-border px-4 py-8 text-center text-sm text-muted">
                Fix the seating numbers to see the grid.
              </p>
            )}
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
          <button type="submit" disabled={isSubmitting || isLoadingCinemas} className={primaryButtonClass}>
            {isSubmitting ? 'Creating…' : 'Create auditorium'}
          </button>
        </div>
      </form>
    </>
  )
}

// True if any seating field is invalid (ignores cinema/name, which don't affect the grid).
function hasSeatingErrors(values: FormValues): boolean {
  const { totalRows, seatsPerRow, vipRows } = validate(values)
  return Boolean(totalRows || seatsPerRow || vipRows)
}

// Mirrors CinemaRepository: a row is VIP when its index >= totalRows - vipRows.
function SeatGridPreview({ rows, seatsPerRow, vipRows }: { rows: number; seatsPerRow: number; vipRows: number }) {
  const rowLabels = Array.from({ length: rows }, (_, i) => String.fromCharCode(65 + i))
  const vipSeats = vipRows * seatsPerRow

  return (
    <div className="rounded-md border border-field-border bg-[#0d0d0d] p-5">
      <div className="mx-auto mb-6 h-1.5 w-2/3 rounded-full bg-gradient-to-r from-transparent via-white/70 to-transparent" />
      <p className="-mt-4 mb-5 text-center font-mono text-[10px] tracking-[0.3em] text-muted">SCREEN</p>

      <div className="overflow-x-auto">
        <div className="mx-auto flex w-max flex-col gap-1">
          {rowLabels.map((label, r) => {
            const isVip = r >= rows - vipRows
            return (
              <div key={label} className="flex items-center gap-1">
                <span className="w-4 font-mono text-[10px] text-muted">{label}</span>
                {Array.from({ length: seatsPerRow }, (_, s) => (
                  <span
                    key={s}
                    title={`${label}${s + 1}${isVip ? ' · VIP' : ''}`}
                    className={'size-2.5 rounded-[3px] ' + (isVip ? 'bg-signal' : 'bg-white/25')}
                  />
                ))}
              </div>
            )
          })}
        </div>
      </div>

      <div className="mt-5 flex flex-wrap gap-x-6 gap-y-2 border-t border-white/10 pt-4 font-mono text-[11px] text-muted">
        <span><span className="mr-2 inline-block size-2.5 rounded-[3px] bg-white/25 align-middle" />STANDARD {rows * seatsPerRow - vipSeats}</span>
        <span><span className="mr-2 inline-block size-2.5 rounded-[3px] bg-signal align-middle" />VIP {vipSeats}</span>
        <span className="text-white">TOTAL {rows * seatsPerRow}</span>
      </div>
    </div>
  )
}
