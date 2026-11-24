import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { Link, useSearchParams } from 'react-router'
import { PublicShell } from '../../../components/layout/PublicShell'
import { getErrorMessage } from '../../../lib/apiClient'
import { formatRuntime, pad, releaseYear } from '../../../lib/format'
import { movieService } from '../../../services/movieService'
import type { Movie } from '../../../types/movie'
import { Poster } from '../components/Poster'
import { posterStyle } from '../components/posterStyle'

type SortKey = 'featured' | 'newest' | 'title' | 'runtime'
type ViewMode = 'grid' | 'list'

const SORTS: { key: SortKey; label: string }[] = [
  { key: 'featured', label: 'Featured' },
  { key: 'newest', label: 'Newest' },
  { key: 'title', label: 'A–Z' },
  { key: 'runtime', label: 'Shortest' },
]

// Dates as "YYYY-MM-DD" strings in the user's local time. Strings in this format
// sort the same way the dates do, so we can compare them with < and >.
const toDateKey = (d: Date) => d.toLocaleDateString('en-CA')
const TODAY = toDateKey(new Date())
const ONE_YEAR_AGO = toDateKey(new Date(new Date().setFullYear(new Date().getFullYear() - 1)))

const isReleased = (m: Movie) => m.releaseDate <= TODAY
// "NEW" = came out in the last 12 months. A rule based on real data, not a hand-picked flag.
const isNew = (m: Movie) => isReleased(m) && m.releaseDate >= ONE_YEAR_AGO

export function MoviesPage() {
  const [movies, setMovies] = useState<Movie[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [reloadKey, setReloadKey] = useState(0)
  const [query, setQuery] = useState('')
  const [sort, setSort] = useState<SortKey>('featured')
  const [view, setView] = useState<ViewMode>('grid')
  // null = "use the default featured movie". Clicking a card puts that movie in the hero.
  const [featuredId, setFeaturedId] = useState<string | null>(null)

  // Genre lives in the URL (?genre=Drama), like the city filter on the cinemas page.
  const [searchParams, setSearchParams] = useSearchParams()
  const selectedGenre = searchParams.get('genre')

  useEffect(() => {
    const controller = new AbortController()
    movieService
      .getAll(controller.signal)
      .then(setMovies)
      .catch((err) => {
        if (err instanceof DOMException && err.name === 'AbortError') return
        setError(getErrorMessage(err))
      })
      .finally(() => {
        if (!controller.signal.aborted) setIsLoading(false)
      })
    return () => controller.abort()
  }, [reloadKey])

  // Genre tabs + counts come from the data, so a new genre shows up without a code change.
  const genres = useMemo(() => {
    const counts = new Map<string, number>()
    for (const m of movies) for (const g of m.genres) counts.set(g, (counts.get(g) ?? 0) + 1)
    return [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
  }, [movies])

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase()
    const filtered = movies.filter(
      (m) => (!selectedGenre || m.genres.includes(selectedGenre)) && (!q || m.title.toLowerCase().includes(q)),
    )
    // Sort a copy: .sort() changes the array in place, and `movies` is React state.
    if (sort === 'newest') return [...filtered].sort((a, b) => b.releaseDate.localeCompare(a.releaseDate))
    if (sort === 'title') return [...filtered].sort((a, b) => a.title.localeCompare(b.title))
    if (sort === 'runtime') return [...filtered].sort((a, b) => a.durationMinutes - b.durationMinutes)
    return filtered // 'featured' = the order the API sends
  }, [movies, selectedGenre, query, sort])

  // The clicked movie, else the newest one that's already out, else whatever is first.
  const featured = movies.find((m) => m.id === featuredId) ?? movies.find(isReleased) ?? movies[0]

  function retry() {
    setIsLoading(true)
    setError(null)
    setReloadKey((k) => k + 1)
  }

  function selectGenre(genre: string | null) {
    setSearchParams(genre ? { genre } : {})
  }

  function feature(movie: Movie) {
    setFeaturedId(movie.id)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  return (
    <PublicShell title={selectedGenre ? `${selectedGenre} movies` : 'Movies'}>
      {isLoading ? (
        <div className="h-[340px] animate-pulse bg-white/[0.06]" aria-hidden="true" />
      ) : (
        featured && <FeaturedHero movie={featured} />
      )}

      <section aria-labelledby="catalog-heading" className="mt-16">
        <p className="font-mono text-[11px] tracking-[0.2em] text-signal">02 — BROWSE</p>

        <div className="mt-3 flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
          <h2 id="catalog-heading" className="flex items-end gap-3 font-display text-[56px] uppercase leading-[0.9] tracking-tight md:text-[72px]">
            The catalog
            <span className="flex items-end gap-1.5 pb-1.5 text-[28px] leading-none text-signal md:text-[36px]">
              {pad(movies.length)}
              <span className="pb-0.5 font-mono text-[10px] tracking-[0.15em] text-muted">TITLES</span>
            </span>
          </h2>

          <label className="flex w-full items-center gap-3 rounded-full border border-white/25 px-4 py-2.5 transition focus-within:border-signal sm:w-[300px]">
            <SearchIcon />
            <span className="sr-only">Search titles</span>
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search titles"
              className="w-full bg-transparent text-sm text-white outline-none placeholder:text-muted"
            />
            <span className="rounded border border-white/25 px-1.5 py-0.5 font-mono text-[9px] tracking-[0.1em] text-muted" aria-hidden="true">
              TITLE
            </span>
          </label>
        </div>

        {/* Toolbar: genre tabs on the left, sort + view on the right. */}
        <div className="mt-8 flex flex-col gap-3 border-y border-white/15 lg:flex-row lg:items-center lg:justify-between">
          <nav aria-label="Filter by genre" className="-mb-px overflow-x-auto">
            <ul className="flex gap-6 whitespace-nowrap">
              <GenreTab label="All" count={movies.length} isActive={!selectedGenre} onSelect={() => selectGenre(null)} />
              {genres.map(([genre, count]) => (
                <GenreTab key={genre} label={genre} count={count} isActive={selectedGenre === genre} onSelect={() => selectGenre(genre)} />
              ))}
            </ul>
          </nav>

          <div className="flex items-center gap-3 pb-3 lg:pb-0">
            <label className="flex items-center gap-2 font-mono text-[10px] tracking-[0.15em] text-muted">
              SORT
              <select
                value={sort}
                onChange={(e) => setSort(e.target.value as SortKey)}
                className="rounded-full border border-white/25 bg-ink px-3 py-1.5 font-mono text-[10px] tracking-[0.1em] text-white uppercase outline-none focus-visible:border-signal"
              >
                {SORTS.map((s) => (
                  <option key={s.key} value={s.key}>
                    {s.label}
                  </option>
                ))}
              </select>
            </label>
            <div className="flex rounded-full border border-white/25 p-0.5" role="group" aria-label="Layout">
              <ViewButton label="Grid view" isActive={view === 'grid'} onClick={() => setView('grid')}>
                <GridIcon />
              </ViewButton>
              <ViewButton label="List view" isActive={view === 'list'} onClick={() => setView('list')}>
                <ListIcon />
              </ViewButton>
            </div>
          </div>
        </div>

        <div className="py-5">
          <p className="text-xs text-white/70" aria-live="polite">
            {selectedGenre || query ? `${pad(visible.length)} of ${pad(movies.length)} titles shown.` : 'Everything playing across CineSeat venues.'}
          </p>
        </div>

        {isLoading ? (
          <ul aria-busy="true" aria-label="Loading movies" className="grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 lg:grid-cols-5">
            {Array.from({ length: 5 }, (_, i) => (
              <li key={i} className="aspect-[2/3] animate-pulse bg-white/[0.06]" />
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
            {movies.length === 0 ? 'No movies have been added yet.' : 'No movies match your search.'}
          </p>
        ) : view === 'grid' ? (
          <ul className="grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 lg:grid-cols-5">
            {visible.map((movie) => (
              <MovieCard key={movie.id} movie={movie} onFeature={() => feature(movie)} />
            ))}
          </ul>
        ) : (
          <ul className="border-t border-white/15">
            {visible.map((movie) => (
              <MovieRow key={movie.id} movie={movie} onFeature={() => feature(movie)} />
            ))}
          </ul>
        )}
      </section>
    </PublicShell>
  )
}

function FeaturedHero({ movie }: { movie: Movie }) {
  const { palette } = posterStyle(movie.id)

  return (
    <section
      aria-labelledby="featured-heading"
      className="relative overflow-hidden px-6 py-10 sm:px-10 md:min-h-[340px]"
      style={{ backgroundColor: palette.bg }}
    >
      {/* A backdrop image (if the movie has one) sits behind a dark fade so the text stays readable. */}
      {movie.backdropUrl && (
        <>
          <img src={movie.backdropUrl} alt="" className="absolute inset-0 size-full object-cover opacity-40" />
          <div className="absolute inset-0 bg-gradient-to-r from-black/80 via-black/50 to-transparent" />
        </>
      )}
      {/* Decorative rings, echoing the poster art. */}
      <svg className="pointer-events-none absolute -top-24 right-[-120px] size-[520px] text-white/10" viewBox="0 0 100 100" aria-hidden="true">
        <circle cx="50" cy="50" r="49" fill="none" stroke="currentColor" strokeWidth="0.3" />
        <circle cx="50" cy="50" r="30" fill="none" stroke="currentColor" strokeWidth="0.3" />
      </svg>

      <div className="relative max-w-md md:max-w-[52%]">
        <p className="font-mono text-[10px] tracking-[0.2em] text-signal">
          FEATURED · {isReleased(movie) ? 'NOW SHOWING' : `COMING ${releaseYear(movie.releaseDate)}`}
        </p>
        <h1 id="featured-heading" className="mt-3 font-display text-[56px] uppercase leading-[0.9] tracking-tight md:text-[80px]">
          {movie.title}
        </h1>
        <p className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-2 font-mono text-[10px] tracking-[0.15em] text-white/80 uppercase">
          <span className="border border-white/70 px-1.5 py-0.5 text-white">{movie.rating}</span>
          <span>{formatRuntime(movie.durationMinutes)}</span>
          <span>{releaseYear(movie.releaseDate)}</span>
          <span>{movie.genres.join(' · ')}</span>
        </p>
        <p className="mt-5 line-clamp-4 text-sm leading-relaxed text-white/80">{movie.description}</p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Link
            to={`/movies/${movie.id}`}
            className="flex items-center gap-2 rounded-full bg-cream px-5 py-2.5 text-xs font-semibold text-black transition hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-signal"
          >
            Get tickets <span aria-hidden="true">→</span>
          </Link>
          {movie.trailerUrl && (
            <a
              href={movie.trailerUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="rounded-full border border-white/40 px-5 py-2.5 text-xs font-semibold text-white transition hover:border-white focus-visible:outline-2 focus-visible:outline-signal"
            >
              Trailer
            </a>
          )}
        </div>
      </div>

      {/* The poster peeks up from the bottom edge, as in the design. key= resets its image state per movie. */}
      <div className="absolute right-6 -bottom-10 hidden w-[180px] md:block lg:right-12 lg:w-[200px]">
        <div className="shadow-2xl ring-1 ring-white/15">
          <Poster key={movie.id} movie={movie} size="hero" />
        </div>
      </div>
    </section>
  )
}

function MovieCard({ movie, onFeature }: { movie: Movie; onFeature: () => void }) {
  return (
    <li className="group flex flex-col">
      <button
        type="button"
        onClick={onFeature}
        aria-label={`Show ${movie.title} in the featured panel`}
        className="block w-full text-left transition group-hover:-translate-y-1 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-signal"
      >
        <Poster movie={movie} isNew={isNew(movie)} />
      </button>
      <h3 className="mt-3 font-display text-base uppercase leading-tight tracking-wide">{movie.title}</h3>
      <p className="mt-1 font-mono text-[10px] tracking-[0.1em] text-muted">
        {formatRuntime(movie.durationMinutes)} · {releaseYear(movie.releaseDate)}
      </p>
      <div className="mt-3 flex items-center justify-between gap-2 border-t border-white/15 pt-3">
        <p className="truncate text-[11px] text-white/70">{movie.genres.join(' · ')}</p>
        <TimesLink movie={movie} />
      </div>
    </li>
  )
}

function MovieRow({ movie, onFeature }: { movie: Movie; onFeature: () => void }) {
  return (
    <li className="flex items-center gap-4 border-b border-white/15 py-3 sm:gap-6">
      <button
        type="button"
        onClick={onFeature}
        aria-label={`Show ${movie.title} in the featured panel`}
        className="w-14 shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-signal"
      >
        <Poster movie={movie} />
      </button>
      <div className="min-w-0 flex-1">
        <h3 className="font-display text-xl uppercase leading-tight tracking-wide sm:text-2xl">
          {movie.title}
          {isNew(movie) && <span className="ml-2 bg-signal px-1.5 py-0.5 align-middle font-mono text-[9px] tracking-[0.1em]">NEW</span>}
        </h3>
        <p className="mt-1 truncate font-mono text-[10px] tracking-[0.1em] text-muted uppercase">
          {movie.rating} · {formatRuntime(movie.durationMinutes)} · {releaseYear(movie.releaseDate)} · {movie.genres.join(' · ')}
        </p>
      </div>
      <TimesLink movie={movie} />
    </li>
  )
}

function TimesLink({ movie }: { movie: Movie }) {
  return (
    <Link
      to={`/movies/${movie.id}`}
      aria-label={`Showtimes for ${movie.title}`}
      className="shrink-0 font-mono text-[10px] font-semibold tracking-[0.15em] text-white transition hover:text-signal focus-visible:outline-2 focus-visible:outline-signal"
    >
      TIMES <span aria-hidden="true">→</span>
    </Link>
  )
}

function GenreTab({ label, count, isActive, onSelect }: { label: string; count: number; isActive: boolean; onSelect: () => void }) {
  return (
    <li>
      <button
        type="button"
        onClick={onSelect}
        aria-pressed={isActive}
        className={
          'relative flex h-12 items-center gap-1 font-mono text-[11px] tracking-[0.15em] uppercase transition focus-visible:outline-2 focus-visible:outline-signal ' +
          (isActive ? 'text-white after:absolute after:inset-x-0 after:bottom-0 after:h-0.5 after:bg-signal' : 'text-muted hover:text-white')
        }
      >
        {label}
        <sup className={'text-[8px] ' + (isActive ? 'text-signal' : '')}>{pad(count)}</sup>
      </button>
    </li>
  )
}

function ViewButton({ label, isActive, onClick, children }: { label: string; isActive: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      aria-pressed={isActive}
      className={
        'flex size-7 items-center justify-center rounded-full transition focus-visible:outline-2 focus-visible:outline-signal ' +
        (isActive ? 'bg-cream text-black' : 'text-muted hover:text-white')
      }
    >
      {children}
    </button>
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

function GridIcon() {
  return (
    <svg width="12" height="12" viewBox="0 0 12 12" fill="currentColor" aria-hidden="true">
      <rect x="0" y="0" width="5" height="5" />
      <rect x="7" y="0" width="5" height="5" />
      <rect x="0" y="7" width="5" height="5" />
      <rect x="7" y="7" width="5" height="5" />
    </svg>
  )
}

function ListIcon() {
  return (
    <svg width="12" height="12" viewBox="0 0 12 12" fill="currentColor" aria-hidden="true">
      <rect x="0" y="1" width="12" height="2" />
      <rect x="0" y="5" width="12" height="2" />
      <rect x="0" y="9" width="12" height="2" />
    </svg>
  )
}
