import { useState, type ReactNode } from 'react'
import { Link, useParams, useSearchParams } from 'react-router'
import { PublicShell } from '../../../components/layout/PublicShell'
import { ApiError, getErrorMessage } from '../../../lib/apiClient'
import { formatPrice, formatRuntime, pad } from '../../../lib/format'
import { useLoad } from '../../../lib/useLoad'
import { addDays } from '../../../lib/utcTime'
import { cinemaService } from '../../../services/cinemaService'
import { movieService } from '../../../services/movieService'
import { showtimeService } from '../../../services/showtimeService'
import type { Cinema } from '../../../types/cinema'
import type { Movie } from '../../../types/movie'
import type { Showtime } from '../../../types/showtime'
import { Poster } from '../../movies/components/Poster'

const DAYS_AHEAD = 7

// Same rules as the movie page: people read times and dates in their own time zone.
const localDateKey = (d: Date) => d.toLocaleDateString('en-CA') // "2026-12-01"
const localTime = (iso: string) => new Date(iso).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })
const dateFromKey = (key: string) => new Date(`${key}T12:00:00`) // noon: can't slip a day

function nextDays(count: number): string[] {
  return Array.from({ length: count }, (_, i) => {
    const d = new Date()
    d.setDate(d.getDate() + i)
    return localDateKey(d)
  })
}

// The API groups screenings by their UTC date, but a local day can start or end on a
// different UTC date. Ask for the UTC day before and after too, then keep the screenings
// that fall on the viewer's chosen local day. Defined outside the component so useLoad
// sees the same function on every render.
async function loadLocalDay(key: string, signal: AbortSignal): Promise<Showtime[]> {
  const [cinemaId, day] = key.split('|')
  const dates = [addDays(day, -1), day, addDays(day, 1)]
  const lists = await Promise.all(dates.map((d) => showtimeService.getByCinemaAndDate(cinemaId, d, signal)))
  return lists.flat().filter((s) => localDateKey(new Date(s.startTime)) === day)
}

const loadMovies = (_key: string, signal: AbortSignal) => movieService.getAll(signal)

type FilmGroup = { movieId: string; title: string; movie?: Movie; screenings: Showtime[] }

// /cinemas/:cinemaId/showtimes — every film on at one cinema on one day.
export function CinemaShowtimesPage() {
  const { cinemaId } = useParams()
  const [searchParams, setSearchParams] = useSearchParams()

  const cinema = useLoad<Cinema>(cinemaId, cinemaService.getById)
  const movies = useLoad<Movie[]>('all', loadMovies)

  const days = nextDays(DAYS_AHEAD)
  const requested = searchParams.get('day')
  const day = requested && days.includes(requested) ? requested : days[0]
  const showtimes = useLoad<Showtime[]>(cinemaId ? `${cinemaId}|${day}` : undefined, loadLocalDay)

  if (cinema.error) {
    const notFound = cinema.error instanceof ApiError && cinema.error.status === 404
    return (
      <PublicShell title={notFound ? 'Venue not found' : 'Venue'}>
        <div className="py-24 text-center">
          <h1 className="font-display text-5xl uppercase">{notFound ? 'Venue not found' : 'Could not load venue'}</h1>
          <p className="mt-3 text-sm text-muted">{notFound ? 'It may have been removed, or the link is wrong.' : getErrorMessage(cinema.error)}</p>
          <Link to="/cinemas" className="mt-6 inline-block text-sm font-semibold underline underline-offset-4 hover:text-signal">
            ← All cinemas
          </Link>
        </div>
      </PublicShell>
    )
  }

  if (!cinema.data) {
    return (
      <PublicShell title="Loading">
        <div aria-busy="true" className="h-40 animate-pulse rounded-md bg-white/5" />
      </PublicShell>
    )
  }

  const venue = cinema.data
  const movieById = new Map((movies.data ?? []).map((m) => [m.id, m]))

  // One group per film, films in order of their first screening of the day.
  const groups: FilmGroup[] = []
  for (const s of [...(showtimes.data ?? [])].sort((a, b) => a.startTime.localeCompare(b.startTime))) {
    let group = groups.find((g) => g.movieId === s.movieId)
    if (!group) {
      group = { movieId: s.movieId, title: s.movieTitle, movie: movieById.get(s.movieId), screenings: [] }
      groups.push(group)
    }
    group.screenings.push(s)
  }
  const screeningCount = showtimes.data?.length ?? 0
  const longDay = dateFromKey(day).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'short' })

  return (
    <PublicShell title={`What's on · ${venue.name}`}>
      <nav aria-label="Breadcrumb" className="font-mono text-[11px] tracking-[0.2em] text-muted uppercase">
        <Link to="/cinemas" className="hover:text-white">Cinemas</Link>
        <span className="mx-2">/</span>
        <Link to={`/cinemas/${venue.id}`} className="hover:text-white">{venue.name}</Link>
        <span className="mx-2">/</span>
        <span className="text-white" aria-current="page">Showtimes</span>
      </nav>

      <div className="mt-5 flex flex-col gap-4 border-b border-white/60 pb-8 md:flex-row md:items-end md:justify-between">
        <h1 className="font-display text-[56px] leading-[0.92] tracking-tight uppercase md:text-[88px]">
          What&apos;s on
          <span className="block text-signal">{venue.name}</span>
        </h1>
        <p className="font-mono text-[11px] leading-relaxed tracking-[0.15em] text-white/70 uppercase md:text-right" aria-live="polite">
          <span className="block">{longDay}</span>
          {showtimes.data && (
            <span className="block">
              {pad(groups.length)} film{groups.length === 1 ? '' : 's'} · {pad(screeningCount)} screening{screeningCount === 1 ? '' : 's'}
            </span>
          )}
          <span className="block">Times in your local time</span>
        </p>
      </div>

      {/* Next 7 days; ?day= in the URL so back/forward and shared links keep the choice. */}
      <div role="group" aria-label="Day" className="mt-8 grid grid-cols-4 gap-2 sm:grid-cols-7">
        {days.map((d) => {
          const date = dateFromKey(d)
          const isActive = d === day
          return (
            <button
              key={d}
              type="button"
              aria-pressed={isActive}
              onClick={() => setSearchParams({ day: d }, { replace: true })}
              className={
                'flex flex-col items-start rounded-sm border px-3 py-2.5 text-left transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-signal ' +
                (isActive ? 'border-cream bg-cream text-black' : 'border-white/20 hover:border-white/60')
              }
            >
              <span className={'font-mono text-[9px] tracking-[0.15em] uppercase ' + (isActive ? 'text-black/60' : 'text-muted')}>
                {date.toLocaleDateString('en-GB', { weekday: 'short' })}
              </span>
              <span className="mt-0.5 font-display text-xl leading-none whitespace-nowrap uppercase">
                {date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}
              </span>
            </button>
          )
        })}
      </div>

      <div className="mt-8 border-t border-white/15">
        {showtimes.isLoading ? (
          <div aria-busy="true" className="flex flex-col gap-4 pt-6">
            <div className="h-28 animate-pulse rounded-md bg-white/5" />
            <div className="h-28 animate-pulse rounded-md bg-white/5" />
          </div>
        ) : showtimes.error ? (
          <Notice>Could not load showtimes. {getErrorMessage(showtimes.error)}</Notice>
        ) : groups.length === 0 ? (
          <Notice>Nothing is scheduled here on {longDay}. Try another day.</Notice>
        ) : (
          <ul>
            {groups.map((g) => (
              <FilmRow key={g.movieId} group={g} cinemaId={venue.id} />
            ))}
          </ul>
        )}
      </div>
    </PublicShell>
  )
}

function FilmRow({ group, cinemaId }: { group: FilmGroup; cinemaId: string }) {
  const { movie } = group
  // Read the clock once when this row first renders, not on every render, so a showtime
  // can't flip to "Started" at a random moment during an unrelated re-render.
  const [now] = useState(() => Date.now())

  return (
    <li className="grid grid-cols-1 gap-4 border-b border-white/15 py-6 md:grid-cols-[minmax(0,300px)_minmax(0,1fr)] md:gap-8">
      <div className="flex gap-4">
        <Link to={`/movies/${group.movieId}`} className="w-16 shrink-0 focus-visible:outline-2 focus-visible:outline-signal sm:w-20" tabIndex={-1} aria-hidden="true">
          {movie ? <Poster movie={movie} size="thumb" /> : <div className="aspect-[2/3] bg-white/10" />}
        </Link>
        <div className="min-w-0">
          <h2 className="font-display text-2xl leading-tight uppercase sm:text-3xl">
            <Link to={`/movies/${group.movieId}`} className="hover:text-signal focus-visible:outline-2 focus-visible:outline-signal">
              {group.title}
            </Link>
          </h2>
          {movie && (
            <p className="mt-1 font-mono text-[10px] leading-relaxed tracking-[0.1em] text-muted">
              {movie.rating} · {formatRuntime(movie.durationMinutes)} · {movie.genres.join(' / ')}
            </p>
          )}
        </div>
      </div>

      <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4" aria-label={`Screenings of ${group.title}`}>
        {group.screenings.map((s) => {
          const started = Date.parse(s.startTime) <= now
          const body = (
            <>
              <p className="font-display text-2xl leading-none">{localTime(s.startTime)}</p>
              <p className="mt-1.5 truncate font-mono text-[9px] tracking-[0.1em] text-muted uppercase">
                to {localTime(s.endTime)} · {s.auditoriumName}
              </p>
              <p className="mt-2 font-mono text-[11px]">{started ? 'Started' : formatPrice(s.basePrice)}</p>
            </>
          )
          return (
            <li key={s.id}>
              {started ? (
                // Already running: shown for completeness, but you can't book it.
                <div className="rounded-sm border border-white/10 px-3 py-3 opacity-40" aria-label={`${localTime(s.startTime)}, ${s.auditoriumName}, already started`}>
                  {body}
                </div>
              ) : (
                <Link
                  to={`/cinemas/${cinemaId}/screens/${s.auditoriumId}?showtime=${s.id}`}
                  aria-label={`${localTime(s.startTime)} in ${s.auditoriumName}, ${formatPrice(s.basePrice)}. Choose seats.`}
                  className="block rounded-sm border border-white/20 px-3 py-3 transition hover:border-signal focus-visible:outline-2 focus-visible:outline-signal"
                >
                  {body}
                </Link>
              )}
            </li>
          )
        })}
      </ul>
    </li>
  )
}

function Notice({ children }: { children: ReactNode }) {
  return <div className="mt-6 rounded-md border border-dashed border-white/20 px-6 py-14 text-center text-[15px] text-white/75">{children}</div>
}
