import { useEffect, useMemo, useState, type ChangeEvent, type ReactNode, type SubmitEvent } from 'react'
import { FormAlert } from '../../../components/ui/FormAlert'
import { useToast } from '../../../components/ui/toast/useToast'
import { ApiError, getErrorMessage } from '../../../lib/apiClient'
import { useLoad } from '../../../lib/useLoad'
import { addDays, addMinutes, hhmmUtc, longDate, overlaps, todayUtc, toUtcIso } from '../../../lib/utcTime'
import { cinemaService } from '../../../services/cinemaService'
import { movieService } from '../../../services/movieService'
import { showtimeService } from '../../../services/showtimeService'
import type { Auditorium, Cinema } from '../../../types/cinema'
import type { Movie } from '../../../types/movie'
import type { CreateShowtimeRequest, Showtime } from '../../../types/showtime'
import { AdminInput, AdminSelect } from '../components/AdminField'
import { primaryButtonClass } from '../components/adminStyles'
import { DayTimeline, type TimelineSlot } from '../components/DayTimeline'
import { FormSection } from '../components/FormSection'
import { PageHeader } from '../components/PageHeader'

// Must match ShowtimeService.CleaningBufferMinutes. Only used for the preview:
// the server computes the real endTime, so a wrong value here can't corrupt data.
const BUFFER_MINUTES = 20

type FormValues = { movieId: string; auditoriumId: string; date: string; time: string; basePrice: string }
type FieldErrors = Partial<Record<keyof FormValues, string>>
type Venue = { cinema: Cinema; auditoriums: Auditorium[] }

// The backend filters by the date a showing *starts*. A late show from the day before can run
// past midnight into our day, and our slot can run into tomorrow, so load all three days.
// Defined outside the component so useLoad gets the same function every render.
async function loadAround(key: string, signal: AbortSignal): Promise<Showtime[]> {
  const [cinemaId, date] = key.split('|')
  const days = [addDays(date, -1), date, addDays(date, 1)]
  const lists = await Promise.all(days.map((d) => showtimeService.getByCinemaAndDate(cinemaId, d, signal)))
  const byId = new Map(lists.flat().map((s) => [s.id, s]))
  return [...byId.values()]
}

function validate(values: FormValues, startIso: string | null): FieldErrors {
  const errors: FieldErrors = {}
  const price = Number(values.basePrice)

  if (!values.movieId) errors.movieId = 'Choose a film.'
  if (!values.auditoriumId) errors.auditoriumId = 'Choose an auditorium.'
  if (!values.date) errors.date = 'Pick a date.'
  if (!values.time) errors.time = 'Pick a start time.'
  else if (startIso && Date.parse(startIso) <= Date.now()) errors.time = 'The start time must be in the future (UTC).'
  if (values.basePrice.trim() === '' || !Number.isFinite(price)) errors.basePrice = 'Enter a price.'
  else if (price < 0 || price > 1_000_000) errors.basePrice = 'Price must be between 0 and 1,000,000.'
  else if (Math.round(price * 100) !== price * 100) errors.basePrice = 'Use at most 2 decimal places.'
  return errors
}

// Earliest start at or after `fromIso` where a slot of `minutes` fits between the booked ones.
// Each time the slot collides, jump to the end of whatever it hit and try again.
function nextFreeStart(fromIso: string, minutes: number, booked: Showtime[]): string {
  let start = fromIso
  for (;;) {
    const end = addMinutes(start, minutes)
    const hits = booked.filter((b) => overlaps(start, end, b.startTime, b.endTime))
    if (hits.length === 0) return start
    start = new Date(Math.max(...hits.map((h) => Date.parse(h.endTime)))).toISOString().replace('.000Z', 'Z')
  }
}

export function NewShowtimePage() {
  const { showToast } = useToast()
  const [values, setValues] = useState<FormValues>(() => ({
    movieId: '', auditoriumId: '', date: addDays(todayUtc(), 1), time: '', basePrice: '',
  }))
  const [movies, setMovies] = useState<Movie[]>([])
  const [venues, setVenues] = useState<Venue[]>([])
  const [isLoadingOptions, setIsLoadingOptions] = useState(true)
  const [optionsError, setOptionsError] = useState<string | null>(null)
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [created, setCreated] = useState<Showtime | null>(null)
  // Bumped after a save (or a 409) so the timeline reloads and shows the latest bookings.
  const [reloadCount, setReloadCount] = useState(0)

  // Load the dropdown options: all films, and every venue with its auditoriums.
  useEffect(() => {
    const controller = new AbortController()
    const { signal } = controller
    Promise.all([
      movieService.getAll(signal),
      cinemaService.getAll(signal).then((cinemas) =>
        Promise.all(cinemas.map(async (cinema) => ({ cinema, auditoriums: await cinemaService.getAuditoriums(cinema.id, signal) }))),
      ),
    ])
      .then(([movieList, venueList]) => {
        setMovies(movieList)
        setVenues(venueList.filter((v) => v.auditoriums.length > 0))
      })
      .catch((err) => {
        if (err instanceof DOMException && err.name === 'AbortError') return
        setOptionsError(getErrorMessage(err))
      })
      .finally(() => {
        if (!signal.aborted) setIsLoadingOptions(false)
      })
    return () => controller.abort()
  }, [])

  // --- Derived values (recomputed each render from the form; nothing to keep in sync) ---
  const movie = movies.find((m) => m.id === values.movieId)
  const venue = venues.find((v) => v.auditoriums.some((a) => a.id === values.auditoriumId))
  const auditorium = venue?.auditoriums.find((a) => a.id === values.auditoriumId)

  const startIso = toUtcIso(values.date, values.time)
  const slotMinutes = movie ? movie.durationMinutes + BUFFER_MINUTES : null
  const endIso = startIso && slotMinutes ? addMinutes(startIso, slotMinutes) : null

  const dayKey = venue && values.date ? `${venue.cinema.id}|${values.date}|${reloadCount}` : undefined
  const day = useLoad(dayKey, loadAround)

  // Screenings in the chosen auditorium (the API returns the whole cinema).
  const booked = useMemo(
    () => (day.data ?? []).filter((s) => s.auditoriumId === values.auditoriumId).sort((a, b) => a.startTime.localeCompare(b.startTime)),
    [day.data, values.auditoriumId],
  )
  const clashes = startIso && endIso ? booked.filter((s) => overlaps(startIso, endIso, s.startTime, s.endTime)) : []
  const suggestion = clashes.length > 0 && startIso && slotMinutes ? nextFreeStart(startIso, slotMinutes, booked) : null

  // Only draw what touches the visible day (00:00 to 06:00 the next morning).
  const dayFrom = `${values.date}T00:00:00Z`
  const dayTo = `${addDays(values.date, 1)}T06:00:00Z`
  const timelineSlots: TimelineSlot[] = booked
    .filter((s) => overlaps(s.startTime, s.endTime, dayFrom, dayTo))
    .map((s) => ({ id: s.id, title: s.movieTitle, startTime: s.startTime, endTime: s.endTime }))
  const draft: TimelineSlot | null =
    movie && startIso && endIso ? { id: 'draft', title: movie.title, startTime: startIso, endTime: endIso } : null

  const requestBody: CreateShowtimeRequest = {
    movieId: values.movieId,
    auditoriumId: values.auditoriumId,
    startTime: startIso ?? '',
    basePrice: Number(values.basePrice) || 0,
  }

  function handleChange(event: ChangeEvent<HTMLInputElement | HTMLSelectElement>) {
    const { name, value } = event.target
    setValues((prev) => ({ ...prev, [name]: value }))
    setFieldErrors((prev) => ({ ...prev, [name]: undefined }))
    setFormError(null)
  }

  function applySuggestion(iso: string) {
    setValues((prev) => ({ ...prev, date: iso.slice(0, 10), time: hhmmUtc(iso) }))
    setFieldErrors((prev) => ({ ...prev, date: undefined, time: undefined }))
  }

  async function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    setFormError(null)

    const errors = validate(values, startIso)
    setFieldErrors(errors)
    if (Object.keys(errors).length > 0) return
    // A friendly early warning only. The server re-checks inside a transaction, which is
    // what actually stops two admins booking the same slot at the same moment.
    if (clashes.length > 0) {
      setFormError(`This slot clashes with ${clashes[0].movieTitle} in ${auditorium?.name}. Pick another start time.`)
      return
    }

    setIsSubmitting(true)
    try {
      const showtime = await showtimeService.create(requestBody)
      setCreated(showtime)
      showToast({ title: 'Screening scheduled', description: `${showtime.movieTitle} · ${showtime.auditoriumName}` })
      setValues((prev) => ({ ...prev, time: '' }))
      setReloadCount((n) => n + 1)
    } catch (err) {
      setFormError(getErrorMessage(err))
      // 409 = someone booked an overlapping slot after our timeline loaded. Reload to show it.
      if (err instanceof ApiError && err.status === 409) setReloadCount((n) => n + 1)
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <>
      <PageHeader
        breadcrumb="PROGRAMMING / SHOWTIMES / NEW"
        title="Schedule screening"
        description="Pick a film, a room and a start time. The end time is calculated for you, and clashes with other screenings show up before you save."
      />

      {created && (
        <div role="status" className="mt-8 rounded-md border border-success/40 bg-success/10 p-5">
          <p className="font-mono text-[11px] tracking-[0.2em] text-success">SCREENING SCHEDULED</p>
          <p className="mt-1 text-[15px]">
            <span className="font-semibold">{created.movieTitle}</span>
            <span className="text-muted">
              {' '}· {created.auditoriumName} · {created.startTime.slice(0, 10)} {hhmmUtc(created.startTime)}–{hhmmUtc(created.endTime)} UTC
            </span>
          </p>
        </div>
      )}

      <form onSubmit={handleSubmit} noValidate>
        <FormSection
          title="What & where"
          description={venue ? `Film from the catalog, room at ${venue.cinema.name}.` : 'Film from the catalog, and the room it plays in.'}
        >
          <div className="grid gap-5 sm:grid-cols-2">
            <AdminSelect
              label="Movie"
              name="movieId"
              value={values.movieId}
              onChange={handleChange}
              disabled={isLoadingOptions}
              error={fieldErrors.movieId ?? optionsError ?? undefined}
              hint={!isLoadingOptions && movies.length === 0 ? 'No films yet. Add a movie first.' : undefined}
            >
              <option value="" disabled>{isLoadingOptions ? 'Loading films…' : 'Select a film'}</option>
              {movies.map((m) => (
                <option key={m.id} value={m.id}>{m.title} · {m.durationMinutes} min</option>
              ))}
            </AdminSelect>

            <AdminSelect
              label="Auditorium"
              name="auditoriumId"
              value={values.auditoriumId}
              onChange={handleChange}
              disabled={isLoadingOptions}
              error={fieldErrors.auditoriumId}
              hint={!isLoadingOptions && venues.length === 0 ? 'No auditoriums yet. Add one first.' : undefined}
            >
              <option value="" disabled>{isLoadingOptions ? 'Loading rooms…' : 'Select an auditorium'}</option>
              {/* optgroup = one heading per venue, so "Screen 1" at two cinemas can't be confused. */}
              {venues.map(({ cinema, auditoriums }) => (
                <optgroup key={cinema.id} label={`${cinema.name} — ${cinema.city}`}>
                  {auditoriums.map((a) => (
                    <option key={a.id} value={a.id}>{a.name}</option>
                  ))}
                </optgroup>
              ))}
            </AdminSelect>
          </div>
        </FormSection>

        <FormSection title="When & price" description="Start time in UTC. Price before seat-type adjustments.">
          <div className="grid gap-5 sm:grid-cols-3">
            <AdminInput label="Date" name="date" type="date" min={todayUtc()}
              value={values.date} onChange={handleChange} error={fieldErrors.date} />
            <AdminInput label="Start (UTC)" name="time" type="time" step={300}
              value={values.time} onChange={handleChange} error={fieldErrors.time} />
            <AdminInput label="Base price" name="basePrice" type="number" inputMode="decimal" min={0} step="0.01"
              placeholder="15.00" value={values.basePrice} onChange={handleChange} error={fieldErrors.basePrice} />
          </div>
        </FormSection>

        <FormSection title="Runtime" description={`Film length plus a ${BUFFER_MINUTES}-minute turnaround buffer.`}>
          <div className="flex flex-wrap items-end gap-x-4 gap-y-2">
            <Figure label="Film">{movie ? movie.durationMinutes : '—'}</Figure>
            <span className="pb-1 text-2xl text-muted" aria-hidden="true">+</span>
            <Figure label="Buffer">{BUFFER_MINUTES}</Figure>
            <span className="pb-1 text-2xl text-muted" aria-hidden="true">=</span>
            <Figure label="Slot · min" accent>{slotMinutes ?? '—'}</Figure>
          </div>
          <dl className="mt-6 grid gap-4 border-t border-white/10 pt-5 sm:grid-cols-2">
            <div>
              <dt className="font-mono text-[10px] tracking-[0.2em] text-muted">STARTS (UTC)</dt>
              <dd className="mt-1 text-[15px]">{startIso ? friendlyTime(startIso) : '—'}</dd>
            </div>
            <div>
              <dt className="font-mono text-[10px] tracking-[0.2em] text-muted">ENDS (UTC)</dt>
              <dd className="mt-1 text-[15px] text-signal">{endIso ? friendlyTime(endIso) : '—'}</dd>
            </div>
          </dl>
        </FormSection>

        <FormSection
          title="The day"
          description={
            auditorium
              ? `${auditorium.name} on ${longDate(values.date)}. Your new slot sits alongside what is already booked.`
              : 'Pick an auditorium to see what it already has booked.'
          }
        >
          {auditorium && values.date ? (
            <>
              <DayTimeline day={values.date} booked={timelineSlots} draft={draft} clashIds={new Set(clashes.map((c) => c.id))} />
              <DayStatus
                isLoading={day.isLoading}
                error={day.error ? getErrorMessage(day.error) : null}
                auditoriumName={auditorium.name}
                bookedCount={timelineSlots.length}
                draft={draft}
                clashes={clashes}
                suggestion={suggestion}
                onUseSuggestion={applySuggestion}
              />
            </>
          ) : (
            <p className="rounded-md border border-dashed border-field-border px-4 py-8 text-center text-sm text-muted">
              Choose an auditorium and a date to see its schedule.
            </p>
          )}
        </FormSection>

        {formError && (
          <div className="mt-8">
            <FormAlert message={formError} />
          </div>
        )}

        <div className="flex justify-end py-8">
          <button type="submit" disabled={isSubmitting || isLoadingOptions} className={primaryButtonClass}>
            {isSubmitting ? 'Scheduling…' : 'Schedule screening'}
          </button>
        </div>
      </form>
    </>
  )
}

// "2026-11-25T22:48:00Z" -> "22:48 · Wed, 25 Nov 2026"
function friendlyTime(iso: string): string {
  return `${hhmmUtc(iso)} · ${longDate(iso.slice(0, 10))}`
}

function Figure({ label, accent, children }: { label: string; accent?: boolean; children: ReactNode }) {
  return (
    <div>
      <p className={'font-mono text-[10px] tracking-[0.2em] uppercase ' + (accent ? 'text-signal' : 'text-muted')}>{label}</p>
      <p className={'mt-1 font-display text-4xl leading-none ' + (accent ? 'text-signal' : '')}>{children}</p>
    </div>
  )
}

// The one-line verdict under the timeline. aria-live so screen readers hear clash/free changes.
function DayStatus({ isLoading, error, auditoriumName, bookedCount, draft, clashes, suggestion, onUseSuggestion }: {
  isLoading: boolean
  error: string | null
  auditoriumName: string
  bookedCount: number
  draft: TimelineSlot | null
  clashes: Showtime[]
  suggestion: string | null
  onUseSuggestion: (iso: string) => void
}) {
  let content: ReactNode
  if (isLoading) content = <span className="text-muted">Loading {auditoriumName}&apos;s schedule…</span>
  else if (error) content = <span className="text-red-400">Could not load existing screenings: {error}</span>
  else if (!draft) {
    content = (
      <span className="text-muted">
        {bookedCount === 0 ? 'Nothing booked yet.' : `${bookedCount} screening${bookedCount === 1 ? '' : 's'} already booked.`} Pick a film and a start time to place yours.
      </span>
    )
  } else if (clashes.length > 0) {
    const c = clashes[0]
    content = (
      <span className="text-red-400">
        <span aria-hidden="true">✕ </span>
        Clashes with {c.movieTitle} ({hhmmUtc(c.startTime)}–{hhmmUtc(c.endTime)}){clashes.length > 1 ? ` and ${clashes.length - 1} more` : ''}.
        {suggestion && (
          <>
            {' '}Next free start:{' '}
            <button type="button" onClick={() => onUseSuggestion(suggestion)} className="font-semibold text-white underline underline-offset-4 hover:text-signal">
              {suggestion.slice(0, 10) !== draft.startTime.slice(0, 10) ? `${suggestion.slice(0, 10)} ` : ''}{hhmmUtc(suggestion)}
            </button>
          </>
        )}
      </span>
    )
  } else {
    content = (
      <span className="text-success">
        <span aria-hidden="true">✓ </span>
        <span className="text-white/85">
          No clashes in {auditoriumName}. {hhmmUtc(draft.startTime)}–{hhmmUtc(draft.endTime)}
          {draft.endTime.slice(0, 10) > draft.startTime.slice(0, 10) ? ' (next day)' : ''} is free.
        </span>
      </span>
    )
  }
  return <p aria-live="polite" className="mt-3 text-sm">{content}</p>
}
