import type { ReactNode } from 'react'
import { Link, useParams } from 'react-router'
import { PublicShell } from '../../../components/layout/PublicShell'
import { ApiError, getErrorMessage } from '../../../lib/apiClient'
import { formatReleaseDate, formatRuntime } from '../../../lib/format'
import { useLoad } from '../../../lib/useLoad'
import { movieService } from '../../../services/movieService'
import type { Movie } from '../../../types/movie'
import { MovieShowtimes } from '../components/MovieShowtimes'
import { Poster } from '../components/Poster'
import { posterStyle } from '../components/posterStyle'

// /movies/:movieId — one film: poster, details, and where/when it's playing.
export function MovieDetailPage() {
  const { movieId } = useParams()
  const movie = useLoad<Movie>(movieId, movieService.getById)

  if (movie.error) {
    const notFound = movie.error instanceof ApiError && movie.error.status === 404
    return (
      <PublicShell title={notFound ? 'Movie not found' : 'Movie'}>
        <div className="py-24 text-center">
          <h1 className="font-display text-5xl uppercase">{notFound ? 'Movie not found' : 'Could not load movie'}</h1>
          <p className="mt-3 text-sm text-muted">{notFound ? 'It may have been removed, or the link is wrong.' : getErrorMessage(movie.error)}</p>
          <Link to="/movies" className="mt-6 inline-block text-sm font-semibold underline underline-offset-4 hover:text-signal">
            ← All movies
          </Link>
        </div>
      </PublicShell>
    )
  }

  if (!movie.data) {
    return (
      <PublicShell title="Loading movie">
        <div aria-busy="true" className="h-72 animate-pulse rounded-md bg-white/5" />
      </PublicShell>
    )
  }

  const film = movie.data
  return (
    <PublicShell title={film.title}>
      <Hero movie={film} />

      <div className="mt-12 grid grid-cols-1 gap-12 md:grid-cols-[minmax(0,260px)_minmax(0,1fr)]">
        <aside>
          <p className="text-[15px] leading-relaxed text-white/85">{film.description}</p>
          <dl className="mt-8 grid grid-cols-2 border-t border-white/15">
            <Fact label="Runtime">{formatRuntime(film.durationMinutes)}</Fact>
            <Fact label="Rating">{film.rating}</Fact>
            <Fact label="Released">{formatReleaseDate(film.releaseDate)}</Fact>
            <Fact label="Minutes">{film.durationMinutes}</Fact>
          </dl>
        </aside>

        <MovieShowtimes movieId={film.id} />
      </div>
    </PublicShell>
  )
}

function Hero({ movie }: { movie: Movie }) {
  const { palette } = posterStyle(movie.id)

  return (
    <section className="relative overflow-hidden rounded-md px-6 py-8 sm:px-10 sm:py-10" style={{ backgroundColor: palette.bg }}>
      {/* A backdrop (if there is one) behind a dark fade keeps the title readable. */}
      {movie.backdropUrl && (
        <>
          <img src={movie.backdropUrl} alt="" className="absolute inset-0 size-full object-cover opacity-35" />
          <div className="absolute inset-0 bg-gradient-to-r from-black/80 via-black/50 to-transparent" />
        </>
      )}
      {/* Decorative rings, echoing the poster art. */}
      <svg className="pointer-events-none absolute -top-32 right-[-160px] size-[560px] text-white/10" viewBox="0 0 100 100" aria-hidden="true">
        <circle cx="50" cy="50" r="49" fill="none" stroke="currentColor" strokeWidth="0.25" />
        <circle cx="50" cy="50" r="30" fill="none" stroke="currentColor" strokeWidth="0.25" />
        <circle cx="50" cy="50" r="12" fill="none" stroke="var(--color-signal)" strokeWidth="0.3" opacity="0.8" />
      </svg>

      <nav aria-label="Breadcrumb" className="relative font-mono text-[10px] tracking-[0.2em] text-white/60 uppercase">
        <Link to="/movies" className="hover:text-white">Movies</Link>
        <span className="mx-2">/</span>
        <span className="text-white" aria-current="page">{movie.title}</span>
      </nav>

      <div className="relative mt-8 flex flex-col gap-8 sm:flex-row sm:items-end">
        <div className="w-36 shrink-0 shadow-2xl ring-1 ring-white/15 sm:w-44">
          <Poster key={movie.id} movie={movie} size="hero" />
        </div>

        <div className="min-w-0">
          <ul className="flex flex-wrap gap-2" aria-label="Genres">
            {movie.genres.map((genre) => (
              <li key={genre}>
                <Link
                  to={`/movies?genre=${encodeURIComponent(genre)}`}
                  className="block rounded-sm bg-white/10 px-2 py-1 font-mono text-[10px] tracking-[0.15em] uppercase hover:bg-white/20"
                >
                  {genre}
                </Link>
              </li>
            ))}
          </ul>
          <h1 className="mt-4 font-display text-[52px] leading-[0.9] tracking-tight uppercase break-words sm:text-[72px] md:text-[96px]">
            {movie.title}
          </h1>
          {movie.trailerUrl && (
            <a
              href={movie.trailerUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-6 inline-flex items-center gap-3 rounded-full border border-white/40 py-1.5 pr-5 pl-1.5 text-xs font-semibold transition hover:border-white focus-visible:outline-2 focus-visible:outline-signal"
            >
              <span className="flex size-7 items-center justify-center rounded-full bg-signal" aria-hidden="true">
                <svg viewBox="0 0 24 24" className="ml-0.5 size-3 fill-current"><path d="M7 4v16l13-8z" /></svg>
              </span>
              Watch trailer
            </a>
          )}
        </div>
      </div>
    </section>
  )
}

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="border-b border-white/15 py-4 odd:pr-4 even:border-l even:pl-4">
      <dt className="font-mono text-[10px] tracking-[0.2em] text-muted uppercase">{label}</dt>
      <dd className="mt-1 font-display text-2xl leading-tight">{children}</dd>
    </div>
  )
}
