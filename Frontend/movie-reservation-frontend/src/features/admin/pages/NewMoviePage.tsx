import { useState, type ChangeEvent, type SubmitEvent } from 'react'
import { FormAlert } from '../../../components/ui/FormAlert'
import { useToast } from '../../../components/ui/toast/useToast'
import { ApiError, getErrorMessage } from '../../../lib/apiClient'
import { movieService } from '../../../services/movieService'
import type { CreateMovieRequest, Movie } from '../../../types/movie'
import { AdminInput, AdminSelect, AdminTextarea } from '../components/AdminField'
import { primaryButtonClass, secondaryButtonClass } from '../components/adminStyles'
import { FormSection } from '../components/FormSection'
import { PageHeader } from '../components/PageHeader'

const RATINGS = ['G', 'PG', 'PG-13', 'R', 'NC-17']
const GENRES = ['Action', 'Sci-Fi', 'Thriller', 'Drama', 'Comedy', 'Animation', 'Horror', 'Adventure', 'Romance']

// Cleaning/ads time added after each screening. Showtime scheduling uses the same idea
// to decide when an auditorium is free again.
const TURNOVER_BUFFER_MIN = 20
const MAX_DESCRIPTION = 2000

// Inputs hold strings (what the user typed); we convert when building the request.
type FormValues = {
  title: string
  description: string
  durationMinutes: string
  releaseDate: string
  rating: string
  posterUrl: string
  backdropUrl: string
  trailerUrl: string
}
type FieldName = keyof FormValues | 'genres'
type FieldErrors = Partial<Record<FieldName, string>>

const EMPTY_FORM: FormValues = {
  title: '',
  description: '',
  durationMinutes: '',
  releaseDate: '',
  rating: 'PG-13',
  posterUrl: '',
  backdropUrl: '',
  trailerUrl: '',
}

function isHttpUrl(value: string): boolean {
  try {
    const url = new URL(value)
    return url.protocol === 'http:' || url.protocol === 'https:'
  } catch {
    return false
  }
}

function validate(values: FormValues, genres: string[]): FieldErrors {
  const errors: FieldErrors = {}
  const duration = Number(values.durationMinutes)

  if (!values.title.trim()) errors.title = 'Enter the movie title.'
  else if (values.title.trim().length > 200) errors.title = 'Keep the title under 200 characters.'
  if (!values.description.trim()) errors.description = 'Add a short synopsis.'
  if (!values.durationMinutes) errors.durationMinutes = 'Enter the runtime in minutes.'
  else if (!Number.isInteger(duration) || duration < 1 || duration > 600)
    errors.durationMinutes = 'Runtime must be a whole number from 1 to 600.'
  if (!values.releaseDate) errors.releaseDate = 'Pick the release date.'
  if (!RATINGS.includes(values.rating)) errors.rating = 'Choose a rating.'
  if (genres.length === 0) errors.genres = 'Pick at least one genre.'
  if (!values.posterUrl.trim()) errors.posterUrl = 'A poster is required for the catalog card.'
  else if (!isHttpUrl(values.posterUrl.trim())) errors.posterUrl = 'Enter a full http(s) link.'
  if (values.backdropUrl.trim() && !isHttpUrl(values.backdropUrl.trim())) errors.backdropUrl = 'Enter a full http(s) link.'
  if (values.trailerUrl.trim() && !isHttpUrl(values.trailerUrl.trim())) errors.trailerUrl = 'Enter a full http(s) link.'
  return errors
}

// 148 -> "2h 28m"
function formatRuntime(minutes: number): string {
  const h = Math.floor(minutes / 60)
  const m = minutes % 60
  return h > 0 ? `${h}h ${m}m` : `${m}m`
}

export function NewMoviePage() {
  const [values, setValues] = useState<FormValues>(EMPTY_FORM)
  const [genres, setGenres] = useState<string[]>([])
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [created, setCreated] = useState<Movie | null>(null)
  const { showToast } = useToast()

  const duration = Number(values.durationMinutes)
  const hasValidDuration = Number.isInteger(duration) && duration > 0

  // Built on every render, so the preview card always matches what will be sent.
  const requestBody: CreateMovieRequest = {
    title: values.title.trim(),
    description: values.description.trim(),
    durationMinutes: hasValidDuration ? duration : 0,
    releaseDate: values.releaseDate,
    posterUrl: values.posterUrl.trim(),
    backdropUrl: values.backdropUrl.trim() || null,
    trailerUrl: values.trailerUrl.trim() || null,
    rating: values.rating,
    // Keep the order of the GENRES list, not the click order.
    genres: GENRES.filter((g) => genres.includes(g)),
  }

  function handleChange(event: ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) {
    const { name, value } = event.target
    setValues((prev) => ({ ...prev, [name]: value }))
    setFieldErrors((prev) => ({ ...prev, [name]: undefined }))
  }

  function toggleGenre(genre: string) {
    setGenres((prev) => (prev.includes(genre) ? prev.filter((g) => g !== genre) : [...prev, genre]))
    setFieldErrors((prev) => ({ ...prev, genres: undefined }))
  }

  function handleReset() {
    setValues(EMPTY_FORM)
    setGenres([])
    setFieldErrors({})
    setFormError(null)
    setCreated(null)
  }

  async function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    setFormError(null)

    const errors = validate(values, genres)
    setFieldErrors(errors)
    if (Object.keys(errors).length > 0) return

    setIsSubmitting(true)
    try {
      const movie = await movieService.create(requestBody)
      setCreated(movie)
      setValues(EMPTY_FORM)
      setGenres([])
      showToast({ title: 'Movie added', description: `${movie.title} is now in the catalog.` })
    } catch (err) {
      // 400 from ASP.NET validation carries per-field messages; show them next to the inputs.
      // Keys arrive camelCased by apiClient, so they match our field names.
      if (err instanceof ApiError && Object.keys(err.fieldErrors).length > 0) {
        const next: FieldErrors = {}
        for (const [field, messages] of Object.entries(err.fieldErrors)) {
          next[field as FieldName] = messages[0]
        }
        setFieldErrors(next)
      }
      setFormError(getErrorMessage(err))
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <>
      <PageHeader
        breadcrumb="PROGRAMMING / CATALOG / NEW"
        title="Add movie"
        description="Put a title in the catalog. Once it has an id, you can schedule it into any auditorium."
      />

      {created && (
        <div role="status" className="mt-8 rounded-md border border-success/40 bg-success/10 p-5">
          <p className="font-mono text-[11px] tracking-[0.2em] text-success">MOVIE ADDED</p>
          <p className="mt-1 text-[15px]">
            <span className="font-semibold">{created.title}</span>
            <span className="text-muted">
              {' '}· {formatRuntime(created.durationMinutes)} · {created.rating}
            </span>
          </p>
        </div>
      )}

      <form onSubmit={handleSubmit} noValidate>
        <FormSection title="Basics" description="Title and synopsis shown on the movie page.">
          <div className="flex flex-col gap-5">
            <AdminInput
              label="Title"
              name="title"
              placeholder="Inception"
              autoComplete="off"
              maxLength={200}
              value={values.title}
              onChange={handleChange}
              error={fieldErrors.title}
            />
            <AdminTextarea
              label="Description"
              name="description"
              placeholder="A thief who steals corporate secrets through dream-sharing technology…"
              rows={3}
              maxLength={MAX_DESCRIPTION}
              value={values.description}
              onChange={handleChange}
              error={fieldErrors.description}
              aside={`${values.description.length} CHARS`}
            />
          </div>
        </FormSection>

        <FormSection title="Details" description="Runtime drives showtime end times and overlap checks.">
          <div className="grid gap-5 sm:grid-cols-3">
            <AdminInput
              label="Duration (min)"
              name="durationMinutes"
              type="number"
              inputMode="numeric"
              min={1}
              max={600}
              placeholder="148"
              value={values.durationMinutes}
              onChange={handleChange}
              error={fieldErrors.durationMinutes}
              hint={
                hasValidDuration
                  ? `${formatRuntime(duration)} · slot ${duration + TURNOVER_BUFFER_MIN} min with buffer`
                  : undefined
              }
            />
            <AdminInput
              label="Release date"
              name="releaseDate"
              type="date"
              value={values.releaseDate}
              onChange={handleChange}
              error={fieldErrors.releaseDate}
            />
            <AdminSelect label="Rating" name="rating" value={values.rating} onChange={handleChange} error={fieldErrors.rating}>
              {RATINGS.map((rating) => (
                <option key={rating} value={rating}>
                  {rating}
                </option>
              ))}
            </AdminSelect>
          </div>
        </FormSection>

        <FormSection title="Genres" description="Used to filter the catalog. Pick at least one.">
          <fieldset aria-describedby={fieldErrors.genres ? 'genres-error' : undefined}>
            <legend className="sr-only">Genres</legend>
            <div className="flex flex-wrap gap-2">
              {GENRES.map((genre) => {
                const selected = genres.includes(genre)
                return (
                  <button
                    key={genre}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => toggleGenre(genre)}
                    className={
                      'h-9 rounded-full border px-4 font-mono text-[11px] uppercase tracking-[0.15em] transition ' +
                      'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-signal ' +
                      (selected
                        ? 'border-signal bg-signal font-semibold text-black'
                        : 'border-white/25 text-white/85 hover:border-white/60 hover:text-white')
                    }
                  >
                    {selected && <span aria-hidden="true">✓ </span>}
                    {genre}
                  </button>
                )
              })}
            </div>
            {fieldErrors.genres && (
              <p id="genres-error" className="mt-3 text-xs text-red-400">
                {fieldErrors.genres}
              </p>
            )}
          </fieldset>
        </FormSection>

        <FormSection title="Media" description="Links to artwork and the trailer.">
          <div className="flex flex-col gap-5">
            <AdminInput
              label="Poster URL"
              name="posterUrl"
              type="url"
              placeholder="https://image.tmdb.org/t/p/w500/…"
              value={values.posterUrl}
              onChange={handleChange}
              error={fieldErrors.posterUrl}
            />
            <AdminInput
              label="Backdrop URL"
              name="backdropUrl"
              type="url"
              placeholder="Optional"
              value={values.backdropUrl}
              onChange={handleChange}
              error={fieldErrors.backdropUrl}
            />
            <AdminInput
              label="Trailer URL"
              name="trailerUrl"
              type="url"
              placeholder="Optional · YouTube link"
              value={values.trailerUrl}
              onChange={handleChange}
              error={fieldErrors.trailerUrl}
            />
          </div>
        </FormSection>

        <FormSection title="Preview" description="How the movie will look in the catalog.">
          <PosterCard request={requestBody} />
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
            {isSubmitting ? 'Adding…' : 'Add movie'}
          </button>
        </div>
      </form>
    </>
  )
}

// What the movie will look like in the catalog. Falls back to a placeholder
// when there's no poster yet or the link doesn't load.
function PosterCard({ request }: { request: CreateMovieRequest }) {
  // Remember which URL failed, so typing a new URL automatically retries.
  const [failedUrl, setFailedUrl] = useState<string | null>(null)
  const showImage = isHttpUrl(request.posterUrl) && failedUrl !== request.posterUrl
  const year = request.releaseDate ? request.releaseDate.slice(0, 4) : '————'

  return (
    <div className="w-40">
      <div className="relative aspect-[2/3] overflow-hidden rounded-sm bg-[#1a2238]">
        {showImage ? (
          <img
            src={request.posterUrl}
            alt=""
            className="absolute inset-0 size-full object-cover"
            onError={() => setFailedUrl(request.posterUrl)}
          />
        ) : (
          <div className="absolute inset-x-6 top-1/4 aspect-square rounded-full border border-signal/80" aria-hidden="true" />
        )}
        {/* Gradient keeps the title readable on top of any poster. */}
        <div className="absolute inset-0 bg-gradient-to-b from-black/50 via-transparent to-black/80" aria-hidden="true" />
        <div className="absolute inset-x-3 top-3 flex justify-between font-mono text-[9px] tracking-[0.15em] text-white/80">
          <span>{request.rating}</span>
          <span>{year}</span>
        </div>
        <p className="absolute inset-x-3 bottom-3 font-display text-2xl uppercase leading-none break-words">
          {request.title || 'Untitled'}
        </p>
      </div>
      <p className="mt-2 text-[11px] leading-snug text-muted">
        {[request.durationMinutes > 0 && formatRuntime(request.durationMinutes), ...request.genres]
          .filter(Boolean)
          .join(' · ') || 'Runtime · genres'}
      </p>
    </div>
  )
}
