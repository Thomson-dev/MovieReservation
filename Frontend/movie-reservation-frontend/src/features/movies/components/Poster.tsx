import { useState } from 'react'
import type { Movie } from '../../../types/movie'
import { posterStyle, type Motif } from './posterStyle'

type PosterProps = {
  movie: Movie
  isNew?: boolean
  // 'card' = catalog tile, 'hero' = the larger poster in the featured section,
  // 'thumb' = small poster next to a title (rating badge hidden: it's printed beside it).
  size?: 'card' | 'hero' | 'thumb'
}

// Shows the real posterUrl image when it loads. Until then (or if the URL is broken)
// the generated artwork + title is what the user sees, so a card is never blank.
export function Poster({ movie, isNew = false, size = 'card' }: PosterProps) {
  const [status, setStatus] = useState<'loading' | 'loaded' | 'failed'>('loading')
  const { palette, motif } = posterStyle(movie.id)
  const showImage = movie.posterUrl && status !== 'failed'

  return (
    <div className="relative aspect-[2/3] w-full overflow-hidden" style={{ backgroundColor: palette.bg }}>
      <MotifArt motif={motif} ink={palette.ink} />

      {showImage && (
        <img
          src={movie.posterUrl}
          alt=""
          loading="lazy"
          onLoad={() => setStatus('loaded')}
          onError={() => setStatus('failed')}
          className={'absolute inset-0 size-full object-cover transition-opacity duration-500 ' + (status === 'loaded' ? 'opacity-100' : 'opacity-0')}
        />
      )}

      <div className={'absolute inset-x-2.5 top-2.5 flex items-start justify-between ' + (size === 'thumb' ? 'hidden' : '')}>
        <span className="border border-white/70 bg-black/20 px-1.5 py-0.5 font-mono text-[9px] tracking-[0.1em] text-white">
          {movie.rating}
        </span>
        {isNew && <span className="bg-signal px-1.5 py-0.5 font-mono text-[9px] font-semibold tracking-[0.1em] text-white">NEW</span>}
      </div>

      {/* A real poster already has the title painted on it, so only label the generated art. */}
      {status !== 'loaded' && (
        <p
          className={
            'absolute font-display uppercase leading-[0.95] break-words text-white ' +
            (size === 'hero' ? 'inset-x-3 bottom-3 text-3xl' : size === 'thumb' ? 'inset-x-1.5 bottom-1.5 text-[11px]' : 'inset-x-3 bottom-3 text-[22px] sm:text-2xl')
          }
        >
          {movie.title}
        </p>
      )}
    </div>
  )
}

function MotifArt({ motif, ink }: { motif: Motif; ink: string }) {
  // viewBox 200x300 matches the 2:3 poster shape; the SVG scales with the card.
  return (
    <svg viewBox="0 0 200 300" className="absolute inset-0 size-full" aria-hidden="true">
      {motif === 'rings' && (
        <g fill="none" stroke={ink} strokeWidth="1.5">
          <circle cx="100" cy="115" r="62" />
          <circle cx="100" cy="115" r="34" />
        </g>
      )}
      {motif === 'dots' && (
        <g fill={ink} opacity="0.75">
          {Array.from({ length: 9 * 6 }, (_, i) => (
            <circle key={i} cx={36 + (i % 9) * 16} cy={40 + Math.floor(i / 9) * 22} r="1.4" />
          ))}
        </g>
      )}
      {motif === 'bars' && (
        <g fill={ink}>
          <rect x="52" y="50" width="16" height="150" />
          <rect x="94" y="82" width="16" height="118" opacity="0.8" />
          <rect x="136" y="104" width="16" height="96" opacity="0.6" />
        </g>
      )}
      {motif === 'sun' && (
        <g>
          <path d="M28 205 A72 72 0 0 1 172 205 Z" fill={ink} />
          <rect x="0" y="205" width="200" height="2" fill={ink} />
        </g>
      )}
    </svg>
  )
}
