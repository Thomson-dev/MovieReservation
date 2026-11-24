import { useMemo, type ReactNode } from 'react'
import { Link, useParams, useSearchParams } from 'react-router'
import { PublicShell } from '../../../components/layout/PublicShell'
import { formatAddress, pad } from '../../../lib/format'
import { ApiError, getErrorMessage } from '../../../lib/apiClient'
import { useLoad } from '../../../lib/useLoad'
import { cinemaService } from '../../../services/cinemaService'
import type { Auditorium, Cinema, Seat } from '../../../types/cinema'
import { useAuth } from '../../auth/hooks/useAuth'
import { SeatLayout, SeatLegend } from '../components/SeatLayout'
import { groupSeats } from '../components/seatUtils'

export function CinemaDetailPage() {
  const { cinemaId } = useParams()
  const { isAdmin } = useAuth()
  const [searchParams, setSearchParams] = useSearchParams()

  const cinema = useLoad<Cinema>(cinemaId, cinemaService.getById)
  const auditoriums = useLoad<Auditorium[]>(cinemaId, cinemaService.getAuditoriums)

  // Selected screen lives in the URL (?screen=…) so the back button and shared links work.
  // Falls back to the first screen when there is none (or it isn't one of this cinema's).
  const screens = auditoriums.data ?? []
  const selected = screens.find((a) => a.id === searchParams.get('screen')) ?? screens[0]

  const seats = useLoad<Seat[]>(selected?.id, cinemaService.getSeats)

  if (cinema.error) {
    const notFound = cinema.error instanceof ApiError && cinema.error.status === 404
    return (
      <Shell title={notFound ? 'Venue not found' : 'Venue'}>
        <div className="py-24 text-center">
          <h1 className="font-display text-5xl uppercase">{notFound ? 'Venue not found' : 'Could not load venue'}</h1>
          <p className="mt-3 text-sm text-muted">{notFound ? 'It may have been removed, or the link is wrong.' : getErrorMessage(cinema.error)}</p>
          <Link to="/cinemas" className="mt-6 inline-block text-sm font-semibold underline underline-offset-4 hover:text-signal">
            ← All cinemas
          </Link>
        </div>
      </Shell>
    )
  }

  if (!cinema.data) {
    return (
      <Shell title="Loading venue">
        <div aria-busy="true">
          <div className="h-2 w-40 rounded bg-white/10" />
          <div className="mt-6 h-16 w-80 animate-pulse rounded bg-white/10" />
          <div className="mt-3 h-16 w-56 animate-pulse rounded bg-white/10" />
        </div>
      </Shell>
    )
  }

  const venue = cinema.data
  const totalSeats = screens.reduce((sum, a) => sum + a.totalSeats, 0)
  const vipKnown = screens.length > 0 && screens.every((a) => a.vipSeats !== undefined)
  const totalVip = screens.reduce((sum, a) => sum + (a.vipSeats ?? 0), 0)

  return (
    <Shell title={venue.name}>
      <nav aria-label="Breadcrumb" className="font-mono text-[11px] tracking-[0.2em] text-muted uppercase">
        <Link to="/cinemas" className="hover:text-white">Cinemas</Link>
        <span className="mx-2">/</span>
        <Link to={`/cinemas?city=${encodeURIComponent(venue.city)}`} className="hover:text-white">{venue.city}</Link>
        <span className="mx-2">/</span>
        <span className="text-white" aria-current="page">{venue.name}</span>
      </nav>

      <h1 className="mt-5 max-w-3xl font-display text-[64px] uppercase leading-[0.92] tracking-tight md:text-[104px]">
        {venue.name}
      </h1>

      <dl className="mt-10 grid grid-cols-2 border-y border-white/80 md:grid-cols-[1.4fr_1fr_1fr_1fr]">
        <Stat label="Address">
          <span className="block font-sans text-[15px] leading-snug">{formatAddress(venue.address, venue.city)}</span>
        </Stat>
        <Stat label="Screens">{auditoriums.data ? pad(screens.length) : '—'}</Stat>
        <Stat label="Seats">{auditoriums.data ? totalSeats : '—'}</Stat>
        <Stat label="VIP seats" accent>{vipKnown ? totalVip : '—'}</Stat>
      </dl>

      <Link
        to={`/cinemas/${venue.id}/showtimes`}
        className="mt-8 inline-flex items-center gap-2 rounded-full bg-cream px-6 py-3 text-sm font-semibold text-black transition hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-signal"
      >
        See what&apos;s on <span aria-hidden="true">→</span>
      </Link>

      <section className="mt-16" aria-labelledby="screens-heading">
        <div className="flex items-end justify-between">
          <h2 id="screens-heading" className="font-display text-4xl uppercase">Screens</h2>
          {isAdmin && (
            <Link
              to={`/admin/auditoriums/new?cinemaId=${venue.id}`}
              className="rounded-full border border-white/25 px-4 py-2 font-mono text-[11px] tracking-[0.15em] text-white/85 transition hover:border-signal hover:text-signal"
            >
              + ADD AUDITORIUM · ADMIN
            </Link>
          )}
        </div>

        <div className="mt-6">
          {auditoriums.isLoading ? (
            <div className="h-80 animate-pulse rounded-md bg-white/5" aria-busy="true" />
          ) : auditoriums.error ? (
            <Notice>
              Could not load this venue's screens. {getErrorMessage(auditoriums.error)}
            </Notice>
          ) : screens.length === 0 ? (
            <Notice>No screens have been added to this venue yet.</Notice>
          ) : (
            <div className="grid grid-cols-1 gap-6 md:grid-cols-[280px_minmax(0,1fr)]">
              <ol className="border-t border-white/15 md:border-t-0">
                {screens.map((screen, i) => {
                  const isActive = screen.id === selected?.id
                  return (
                    <li key={screen.id}>
                      <button
                        type="button"
                        aria-pressed={isActive}
                        onClick={() => setSearchParams({ screen: screen.id }, { replace: true })}
                        className={
                          'flex w-full items-center gap-5 border-b border-white/15 px-4 py-5 text-left transition ' +
                          'focus-visible:outline-2 focus-visible:outline-signal ' +
                          (isActive ? 'bg-cream text-black' : 'hover:bg-white/5')
                        }
                      >
                        <span className={'font-mono text-xs ' + (isActive ? 'text-signal' : 'text-muted')}>{pad(i + 1)}</span>
                        <span className="line-clamp-2 flex-1 font-display text-xl leading-tight uppercase">{screen.name}</span>
                        <span className={'shrink-0 font-mono text-[11px] ' + (isActive ? 'text-black/60' : 'text-muted')}>
                          {screen.vipSeats !== undefined ? `${screen.vipSeats} VIP` : `${screen.totalSeats} seats`}
                        </span>
                      </button>
                    </li>
                  )
                })}
              </ol>

              {selected && <ScreenPanel cinemaId={venue.id} screen={selected} seats={seats} />}
            </div>
          )}
        </div>
      </section>
    </Shell>
  )
}

function ScreenPanel({ cinemaId, screen, seats }: { cinemaId: string; screen: Auditorium; seats: { data?: Seat[]; error?: Error; isLoading: boolean } }) {
  const grouped = useMemo(() => (seats.data ? groupSeats(seats.data) : null), [seats.data])
  const rows = grouped?.summary.rows ?? []

  return (
    <article className="flex flex-col rounded-md border border-white/15 bg-white/[0.03]" aria-live="polite">
      <header className="flex flex-wrap items-start justify-between gap-4 px-6 pt-6">
        <div>
          <p className="font-mono text-[11px] tracking-[0.2em] text-muted">LAYOUT PREVIEW</p>
          <h3 className="mt-1 font-display text-3xl uppercase">{screen.name}</h3>
        </div>
        {grouped && <SeatLegend counts={grouped.summary.counts} />}
      </header>

      <div className="flex min-h-72 flex-1 items-center px-6 py-10">
        {seats.isLoading ? (
          <p className="w-full text-center text-sm text-muted">Loading seats…</p>
        ) : seats.error ? (
          <p className="w-full text-center text-sm text-red-300">{getErrorMessage(seats.error)}</p>
        ) : grouped && rows.length > 0 ? (
          <SeatLayout byRow={grouped.byRow} maxPerRow={grouped.summary.maxPerRow} />
        ) : (
          <p className="w-full text-center text-sm text-muted">This screen has no seats.</p>
        )}
      </div>

      <footer className="flex flex-wrap items-center justify-between gap-4 border-t border-white/15 px-6 py-4">
        <p className="font-mono text-[11px] tracking-[0.18em] text-white/70">
          {rows.length > 0
            ? `ROWS ${rows[0]}–${rows[rows.length - 1]} · ${grouped!.summary.maxPerRow} PER ROW · ${seats.data!.length} SEATS`
            : `${screen.totalSeats} SEATS`}
        </p>
        {rows.length > 0 && (
          <Link
            to={`/cinemas/${cinemaId}/screens/${screen.id}`}
            className="flex items-center gap-2 rounded-full bg-cream px-5 py-2.5 text-sm font-semibold text-black transition hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-signal"
          >
            Open seat map <span aria-hidden="true">→</span>
          </Link>
        )}
      </footer>
    </article>
  )
}

function Stat({ label, accent = false, children }: { label: string; accent?: boolean; children: ReactNode }) {
  return (
    <div className="border-white/15 px-4 py-5 first:pl-0 not-first:border-l max-md:nth-3:border-l-0 max-md:nth-3:pl-0 max-md:[&:nth-child(n+3)]:border-t">
      <dt className="font-mono text-[10px] tracking-[0.2em] text-muted uppercase">{label}</dt>
      <dd className={'mt-2 font-display text-4xl leading-none ' + (accent ? 'text-signal' : '')}>{children}</dd>
    </div>
  )
}

function Notice({ children }: { children: ReactNode }) {
  return <div className="rounded-md border border-dashed border-white/20 px-6 py-14 text-center text-[15px] text-white/75">{children}</div>
}

function Shell({ title, children }: { title: string; children: ReactNode }) {
  return <PublicShell title={title}>{children}</PublicShell>
}
