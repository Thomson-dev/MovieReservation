import type { ReactNode } from 'react'
import { Link, useSearchParams } from 'react-router'
import { getErrorMessage } from '../../../lib/apiClient'
import { formatPrice, pad } from '../../../lib/format'
import { useLoad } from '../../../lib/useLoad'
import { cinemaService } from '../../../services/cinemaService'
import { showtimeService } from '../../../services/showtimeService'
import type { Auditorium } from '../../../types/cinema'
import type { MovieShowtime } from '../../../types/showtime'

const DAYS_AHEAD = 7

// Times are stored in UTC; people read them in their own time zone. So every
// "what day / what time" question below is answered in the viewer's local time.
const localDateKey = (d: Date) => d.toLocaleDateString('en-CA') // "2026-12-01"
const localTime = (iso: string) => new Date(iso).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })
// Noon, so the date can't slip to the day before/after whatever the time zone.
const dateFromKey = (key: string) => new Date(`${key}T12:00:00`)

function nextDays(count: number): string[] {
  return Array.from({ length: count }, (_, i) => {
    const d = new Date()
    d.setDate(d.getDate() + i)
    return localDateKey(d)
  })
}

// "Standard and VIP" etc., from the auditorium's seat counts.
function seatMix(auditorium: Auditorium | undefined): string {
  if (!auditorium || auditorium.vipSeats === undefined) return ''
  const { vipSeats, totalSeats } = auditorium
  if (vipSeats === 0) return 'Standard seating'
  if (vipSeats >= totalSeats) return 'All VIP'
  return vipSeats / totalSeats > 0.5 ? 'Mostly VIP' : 'Standard and VIP'
}

// Cinema tabs + 7-day strip + the list of screenings for the chosen cinema and day.
// The chosen cinema/day live in the URL (?cinema=…&day=…), so back/forward and shared links keep them.
export function MovieShowtimes({ movieId }: { movieId: string }) {
  const showtimes = useLoad<MovieShowtime[]>(movieId, showtimeService.getByMovie)
  const [searchParams, setSearchParams] = useSearchParams()

  const all = showtimes.data ?? []
  const cinemas = [...new Map(all.map((s) => [s.cinemaId, s.cinemaName])).entries()]
    .map(([id, name]) => ({ id, name }))
    .sort((a, b) => a.name.localeCompare(b.name))
  const cinema = cinemas.find((c) => c.id === searchParams.get('cinema')) ?? cinemas[0]
  const auditoriums = useLoad<Auditorium[]>(cinema?.id, cinemaService.getAuditoriums)

  const days = nextDays(DAYS_AHEAD)
  const atCinema = all.filter((s) => s.cinemaId === cinema?.id)
  const countOn = (day: string) => atCinema.filter((s) => localDateKey(new Date(s.startTime)) === day).length
  // Requested day if it's in range; otherwise the first day that has something on.
  const requestedDay = searchParams.get('day')
  const day = requestedDay && days.includes(requestedDay) ? requestedDay : (days.find((d) => countOn(d) > 0) ?? days[0])
  const rows = atCinema
    .filter((s) => localDateKey(new Date(s.startTime)) === day)
    .sort((a, b) => a.startTime.localeCompare(b.startTime))

  function choose(next: { cinema?: string; day?: string }) {
    setSearchParams(
      (prev) => {
        const params = new URLSearchParams(prev)
        if (next.cinema) {
          params.set('cinema', next.cinema)
          params.delete('day') // a new cinema starts on its first day with screenings
        }
        if (next.day) params.set('day', next.day)
        return params
      },
      { replace: true },
    )
  }

  return (
    <section aria-labelledby="showtimes-heading" className="min-w-0">
      <div className="flex items-end justify-between gap-4 border-b border-white/30 pb-3">
        <h2 id="showtimes-heading" className="font-display text-4xl uppercase">Showtimes</h2>
        {cinema && (
          <Link
            to={`/cinemas/${cinema.id}/showtimes?day=${day}`}
            className="pb-1 text-right font-mono text-[10px] tracking-[0.15em] text-white/80 uppercase underline underline-offset-4 hover:text-signal"
          >
            All films at this cinema →
          </Link>
        )}
      </div>

      {showtimes.isLoading ? (
        <div aria-busy="true" className="mt-6 space-y-3">
          <div className="h-9 w-2/3 animate-pulse rounded-full bg-white/5" />
          <div className="h-16 animate-pulse rounded-md bg-white/5" />
          <div className="h-20 animate-pulse rounded-md bg-white/5" />
        </div>
      ) : showtimes.error ? (
        <Notice>Could not load showtimes. {getErrorMessage(showtimes.error)}</Notice>
      ) : cinemas.length === 0 ? (
        // The API answers 200 with [] when this movie has nothing scheduled in the next 7 days.
        <Notice>No screenings in the next {DAYS_AHEAD} days. Check back soon.</Notice>
      ) : (
        <>
          {/* Cinemas showing this film */}
          <div role="group" aria-label="Cinema" className="mt-5 flex flex-wrap gap-2">
            {cinemas.map((c) => (
              <button
                key={c.id}
                type="button"
                aria-pressed={c.id === cinema?.id}
                onClick={() => choose({ cinema: c.id })}
                className={
                  'rounded-full border px-4 py-2 text-xs font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-signal ' +
                  (c.id === cinema?.id ? 'border-cream bg-cream text-black' : 'border-white/25 text-white/85 hover:border-white')
                }
              >
                {c.name}
              </button>
            ))}
          </div>

          {/* The next 7 days. Days with nothing on are dimmed but still selectable. */}
          <div role="group" aria-label="Day" className="mt-5 grid grid-cols-7 gap-1.5 sm:gap-2">
            {days.map((d) => {
              const date = dateFromKey(d)
              const count = countOn(d)
              const isActive = d === day
              return (
                <button
                  key={d}
                  type="button"
                  aria-pressed={isActive}
                  aria-label={`${date.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })}, ${count} screening${count === 1 ? '' : 's'}`}
                  onClick={() => choose({ day: d })}
                  className={
                    'flex flex-col items-center rounded-sm border py-2 transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-signal sm:py-3 ' +
                    (isActive
                      ? 'border-signal bg-signal text-black'
                      : count > 0
                        ? 'border-white/20 hover:border-white/60'
                        : 'border-white/10 text-white/35 hover:border-white/30')
                  }
                >
                  <span className="font-mono text-[9px] tracking-[0.15em] uppercase">{date.toLocaleDateString('en-GB', { weekday: 'short' })}</span>
                  <span className="mt-0.5 font-display text-xl leading-none sm:text-2xl">{date.getDate()}</span>
                </button>
              )
            })}
          </div>

          <p className="mt-6 font-mono text-[10px] tracking-[0.15em] text-muted uppercase" aria-live="polite">
            {cinema?.name} · {dateFromKey(day).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'short', year: 'numeric' })} ·{' '}
            {pad(rows.length)} screening{rows.length === 1 ? '' : 's'}
          </p>

          {rows.length === 0 ? (
            <div className="mt-3">
              <Notice>Nothing on this day here. Try another day{cinemas.length > 1 ? ' or cinema' : ''}.</Notice>
            </div>
          ) : (
            <ul className="mt-3 flex flex-col gap-2">
              {rows.map((s) => (
                <ShowtimeRow key={s.id} showtime={s} seats={seatMix(auditoriums.data?.find((a) => a.id === s.auditoriumId))} />
              ))}
            </ul>
          )}
        </>
      )}
    </section>
  )
}

function ShowtimeRow({ showtime, seats }: { showtime: MovieShowtime; seats: string }) {
  const start = localTime(showtime.startTime)
  return (
    <li>
      {/* The whole row is the link: a much bigger tap target than the arrow alone. */}
      <Link
        to={`/cinemas/${showtime.cinemaId}/screens/${showtime.auditoriumId}?showtime=${showtime.id}`}
        aria-label={`${start} in ${showtime.auditoriumName}, from ${formatPrice(showtime.basePrice)}. Choose seats.`}
        className="group flex items-center gap-4 rounded-sm border border-white/15 bg-white/2 px-4 py-3 transition hover:border-white/40 focus-visible:outline-2 focus-visible:outline-signal sm:gap-6"
      >
        <div className="shrink-0 sm:w-20">
          <p className="font-display text-3xl leading-none">{start}</p>
          <p className="mt-1 font-mono text-[9px] tracking-[0.15em] whitespace-nowrap text-muted">ENDS {localTime(showtime.endTime)}</p>
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold">{showtime.auditoriumName}</p>
          {seats && <p className="mt-0.5 truncate text-xs text-muted">{seats}</p>}
        </div>
        <p className="shrink-0 font-mono text-sm">{formatPrice(showtime.basePrice)}</p>
        {/* Decorative: the whole row is the link. Hidden on phones to give the text room. */}
        <span
          aria-hidden="true"
          className="hidden size-9 shrink-0 sm:flex items-center justify-center rounded-full border border-white/60 transition group-hover:border-signal group-hover:bg-signal group-hover:text-black"
        >
          →
        </span>
      </Link>
    </li>
  )
}

function Notice({ children }: { children: ReactNode }) {
  return <div className="mt-6 rounded-md border border-dashed border-white/20 px-6 py-12 text-center text-[15px] text-white/75">{children}</div>
}
