import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { PublicShell } from '../../../components/layout/PublicShell'
import { formatAddress, pad } from '../../../lib/format'
import { getErrorMessage } from '../../../lib/apiClient'
import { cinemaService } from '../../../services/cinemaService'
import type { Cinema } from '../../../types/cinema'

export function CinemasPage() {
  const [cinemas, setCinemas] = useState<Cinema[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [reloadKey, setReloadKey] = useState(0)
  const [query, setQuery] = useState('')

  // The selected city lives in the URL (?city=Lagos), so a filtered list can be shared or bookmarked
  // and the browser back button undoes a filter.
  const [searchParams, setSearchParams] = useSearchParams()
  const selectedCity = searchParams.get('city')

  useEffect(() => {
    const controller = new AbortController()
    cinemaService
      .getAll(controller.signal)
      .then(setCinemas)
      .catch((err) => {
        if (err instanceof DOMException && err.name === 'AbortError') return
        setError(getErrorMessage(err))
      })
      .finally(() => {
        if (!controller.signal.aborted) setIsLoading(false)
      })
    return () => controller.abort()
  }, [reloadKey])

  // Cities and their venue counts come from the data, so a new city appears without a code change.
  const cities = useMemo(() => {
    const counts = new Map<string, number>()
    for (const c of cinemas) counts.set(c.city, (counts.get(c.city) ?? 0) + 1)
    return [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
  }, [cinemas])

  // Derived, not stored in state: the list is always computed from the data + filters,
  // so it can never get out of sync with them.
  const visible = useMemo(() => {
    const q = query.trim().toLowerCase()
    return cinemas.filter(
      (c) =>
        (!selectedCity || c.city === selectedCity) &&
        (!q || c.name.toLowerCase().includes(q) || c.address.toLowerCase().includes(q)),
    )
  }, [cinemas, selectedCity, query])

  // Only show totals when the API actually sends them; never invent numbers.
  const hasStats = cinemas.length > 0 && cinemas.every((c) => c.auditoriumCount !== undefined)
  const totalScreens = cinemas.reduce((sum, c) => sum + (c.auditoriumCount ?? 0), 0)

  // Reset to "loading" in the click handler, not in the effect: the effect only syncs with the API.
  function retry() {
    setIsLoading(true)
    setError(null)
    setReloadKey((k) => k + 1)
  }

  function selectCity(city: string | null) {
    setSearchParams(city ? { city } : {})
  }

  return (
    <PublicShell title={selectedCity ? `Cinemas in ${selectedCity}` : 'Pick your cinema'}>
        <section className="grid gap-10 border-b border-white/80 pb-12 md:grid-cols-2 md:gap-20">
          <div>
            <p className="font-mono text-[11px] tracking-[0.2em] text-muted">
              DIRECTORY · {pad(cinemas.length)} VENUES{hasStats && ` · ${pad(totalScreens)} SCREENS`}
            </p>
            <h1 className="mt-4 font-display text-[64px] uppercase leading-[0.92] tracking-tight md:text-[96px]">
              Pick your <span className="block text-signal">cinema.</span>
            </h1>
            <p className="mt-6 max-w-sm text-[15px] leading-relaxed text-white/75">
              Every venue, every screen, every seat, mapped before you leave the house.
            </p>
          </div>

          <nav aria-label="Filter by city" className="self-end">
            <ul className="border-t border-white/80">
              <CityOption label="All cities" count={cinemas.length} isActive={!selectedCity} onSelect={() => selectCity(null)} />
              {cities.map(([city, count]) => (
                <CityOption key={city} label={city} count={count} isActive={selectedCity === city} onSelect={() => selectCity(city)} />
              ))}
            </ul>
          </nav>
        </section>

        <div className="flex flex-col gap-4 border-b border-white/80 py-6 sm:flex-row sm:items-center sm:justify-between">
          <p className="font-mono text-[11px] tracking-[0.2em] text-muted uppercase" aria-live="polite">
            {selectedCity ?? 'All cities'} — {pad(visible.length)} venues
          </p>
          <label className="flex w-full items-center gap-3 border-b border-white/40 pb-2 transition focus-within:border-signal sm:w-[300px]">
            <SearchIcon />
            <span className="sr-only">Search venues</span>
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search name or area"
              className="w-full bg-transparent text-sm text-white outline-none placeholder:text-muted"
            />
          </label>
        </div>

        {isLoading ? (
          <ul aria-busy="true" aria-label="Loading venues">
            {Array.from({ length: 4 }, (_, i) => (
              <li key={i} className="flex h-[84px] items-center gap-12 border-b border-white/15 px-2">
                <span className="h-2 w-4 rounded bg-white/10" />
                <span className="h-7 w-72 animate-pulse rounded bg-white/10" />
              </li>
            ))}
          </ul>
        ) : error ? (
          <div role="alert" className="py-16 text-center">
            <p className="text-sm text-white/80">{error}</p>
            <button
              type="button"
              onClick={retry}
              className="mt-5 rounded-full border border-white/60 px-6 py-2.5 text-sm font-semibold transition hover:bg-white/10"
            >
              Try again
            </button>
          </div>
        ) : visible.length === 0 ? (
          <p className="py-16 text-center text-sm text-muted">
            {cinemas.length === 0 ? 'No venues have been added yet.' : 'No venues match your search.'}
          </p>
        ) : (
          <ol>
            {visible.map((cinema, i) => (
              <VenueRow key={cinema.id} cinema={cinema} index={i + 1} />
            ))}
          </ol>
        )}
    </PublicShell>
  )
}

function CityOption({ label, count, isActive, onSelect }: { label: string; count: number; isActive: boolean; onSelect: () => void }) {
  return (
    <li className="border-b border-white/15">
      <button
        type="button"
        onClick={onSelect}
        aria-pressed={isActive}
        className="group flex w-full items-center gap-3 px-1 py-3 text-left transition hover:bg-white/[0.04] focus-visible:outline-2 focus-visible:outline-signal"
      >
        <span
          className={'size-[6px] rounded-full ' + (isActive ? 'bg-signal' : 'border border-white/60 group-hover:border-white')}
          aria-hidden="true"
        />
        <span className={'flex-1 font-display text-lg uppercase tracking-wide transition ' + (isActive ? 'text-signal' : 'text-white/85 group-hover:text-white')}>
          {label}
        </span>
        <span className="font-mono text-[11px] text-muted">{pad(count)}</span>
      </button>
    </li>
  )
}

function VenueRow({ cinema, index }: { cinema: Cinema; index: number }) {
  return (
    <li className="border-b border-white/15">
      {/* The whole row is one link: a big click target, and one tab stop per venue. */}
      <Link
        to={`/cinemas/${cinema.id}`}
        className="group flex min-h-[84px] items-center gap-4 px-2 py-4 transition hover:bg-white/[0.05] focus-visible:bg-white/[0.05] focus-visible:outline-none sm:gap-10"
      >
      <span className="hidden w-6 font-mono text-xs text-muted sm:block">{pad(index)}</span>
      <div className="flex min-w-0 flex-1 flex-col gap-1 lg:flex-row lg:items-baseline lg:gap-5">
        <h2 className="font-display text-[28px] uppercase leading-tight tracking-tight transition group-hover:text-signal md:text-[32px]">{cinema.name}</h2>
        <p className="truncate text-sm text-white/60">{formatAddress(cinema.address, cinema.city)}</p>
      </div>
      {cinema.auditoriumCount !== undefined && (
        <p className="hidden gap-4 font-mono text-xs whitespace-nowrap text-white/70 md:flex">
          <span>{pad(cinema.auditoriumCount)} screens</span>
          {cinema.totalSeats !== undefined && <span>{cinema.totalSeats} seats</span>}
        </p>
      )}
      <span
        aria-hidden="true"
        className="flex size-11 shrink-0 items-center justify-center rounded-full border border-white/60 transition group-hover:border-signal group-hover:bg-signal group-focus-visible:border-signal group-focus-visible:bg-signal"
      >
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="transition group-hover:translate-x-0.5">
          <path d="M5 12h14M13 6l6 6-6 6" />
        </svg>
      </span>
      </Link>
    </li>
  )
}

function SearchIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true" className="shrink-0 text-white/60">
      <circle cx="11" cy="11" r="7" />
      <path d="m20 20-3.5-3.5" />
    </svg>
  )
}
