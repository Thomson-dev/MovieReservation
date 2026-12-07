import type { Seat } from '../../../types/cinema'
import { Link } from 'react-router'
import { formatPrice, pad } from '../../../lib/format'

const shortType: Record<Seat['seatType'], string> = { Standard: 'STD', VIP: 'VIP', Accessible: 'ACC' }

type TicketPanelProps = {
  screenName: string
  seats: Seat[] // selected, already sorted
  maxSeats: number
  notice: string | null
  startTime?: string
  seatTypePrices?: Record<Seat['seatType'], number>
  isLoggedIn: boolean
  canReserve: boolean
  isSubmitting: boolean
  showtimesHref: string
  onContinue: () => void
  onRemove: (seat: Seat) => void
  onClear: () => void
}

// Styled like a ticket stub: the dashed line with two "punched" half circles.
export function TicketPanel({
  screenName,
  seats,
  maxSeats,
  notice,
  startTime,
  seatTypePrices,
  isLoggedIn,
  canReserve,
  isSubmitting,
  showtimesHref,
  onContinue,
  onRemove,
  onClear,
}: TicketPanelProps) {
  const count = (type: Seat['seatType']) => seats.filter((s) => s.seatType === type).length
  const accessible = count('Accessible')
  const total = seatTypePrices ? seats.reduce((sum, seat) => sum + seatTypePrices[seat.seatType], 0) : undefined

  return (
    <aside aria-label="Your selection" className="relative rounded-md border border-white/80 bg-ink">
      <div className="px-5 pt-5 pb-6">
        <div className="flex items-start justify-between gap-3">
          <h2 className="font-display text-3xl whitespace-nowrap uppercase" aria-live="polite">Admit {pad(seats.length)}</h2>
          <p className="min-w-0 truncate pt-2 font-mono text-[10px] tracking-[0.18em] text-muted uppercase" title={screenName}>{screenName}</p>
        </div>

        {seats.length === 0 ? (
          <p className="mt-4 text-sm leading-relaxed text-white/60">Tap a seat on the map to add it. You can pick up to {maxSeats}.</p>
        ) : (
          <ul className="mt-4 flex flex-wrap gap-2">
            {seats.map((seat) => (
              <li key={seat.id} className="flex items-center gap-2 rounded-[4px] border border-white/25 py-1.5 pr-1.5 pl-3">
                <span className="font-display text-base">{seat.rowLabel}{seat.seatNumber}</span>
                <span className={'font-mono text-[9px] ' + (seat.seatType === 'VIP' ? 'text-signal' : 'text-muted')}>{shortType[seat.seatType]}</span>
                <button
                  type="button"
                  onClick={() => onRemove(seat)}
                  aria-label={`Remove seat ${seat.rowLabel}${seat.seatNumber}`}
                  className="flex size-5 items-center justify-center rounded-full text-white/60 hover:bg-white/10 hover:text-white focus-visible:outline-2 focus-visible:outline-signal"
                >
                  ×
                </button>
              </li>
            ))}
          </ul>
        )}
        {notice && <p role="status" className="mt-3 text-xs text-signal">{notice}</p>}
      </div>

      {startTime && (
        <p className="mx-5 border-t border-white/15 pt-4 font-mono text-[10px] leading-relaxed tracking-[0.12em] text-white/70">
          {new Date(startTime).toLocaleString()}
          {seatTypePrices && (
            <span className="mt-1 block">
              Standard · {formatPrice(seatTypePrices.Standard)} &nbsp; VIP · {formatPrice(seatTypePrices.VIP)}
            </span>
          )}
        </p>
      )}

      <div className="relative" aria-hidden="true">
        <div className="mx-5 border-t border-dashed border-white/30" />
        <span className="absolute top-1/2 -left-[9px] size-4 -translate-y-1/2 rounded-full border border-white/80 bg-ink [clip-path:inset(0_0_0_50%)]" />
        <span className="absolute top-1/2 -right-[9px] size-4 -translate-y-1/2 rounded-full border border-white/80 bg-ink [clip-path:inset(0_50%_0_0)]" />
      </div>

      <div className="px-5 pt-5 pb-6">
        <dl className="grid grid-cols-2 gap-4">
          <div>
            <dt className="font-mono text-[10px] tracking-[0.2em] text-muted">STANDARD</dt>
            <dd className="mt-1 font-display text-3xl">{pad(count('Standard'))}</dd>
          </div>
          <div>
            <dt className="font-mono text-[10px] tracking-[0.2em] text-muted">VIP</dt>
            <dd className="mt-1 font-display text-3xl text-signal">{pad(count('VIP'))}</dd>
          </div>
          {accessible > 0 && (
            <div>
              <dt className="font-mono text-[10px] tracking-[0.2em] text-muted">ACCESSIBLE</dt>
              <dd className="mt-1 font-display text-3xl text-sky-400">{pad(accessible)}</dd>
            </div>
          )}
        </dl>

        {total !== undefined && seats.length > 0 && (
          <div className="mt-5 flex items-end justify-between border-t border-white/15 pt-4">
            <span className="font-mono text-[10px] tracking-[0.2em] text-muted">TOTAL</span>
            <span className="font-display text-3xl">{formatPrice(total)}</span>
          </div>
        )}

        <button
          type="button"
          disabled={!startTime || seats.length === 0 || isSubmitting || (isLoggedIn && !canReserve)}
          onClick={onContinue}
          className="mt-6 flex h-12 w-full items-center justify-between rounded-full bg-cream px-5 text-sm font-semibold text-black transition hover:bg-white disabled:cursor-not-allowed disabled:opacity-50"
        >
          {!startTime
            ? 'Choose a showtime first'
            : isSubmitting
              ? 'Reserving…'
              : isLoggedIn && !canReserve
                ? 'Customer account required'
                : !isLoggedIn
                  ? 'Log in to reserve'
                  : 'Reserve seats'}
          <span aria-hidden="true">→</span>
        </button>
        {!startTime && (
          <p className="mt-2 text-center text-xs text-muted">
            <Link to={showtimesHref} className="underline underline-offset-4 hover:text-white">
              Choose a screening
            </Link>
            {' '}to see availability and book.
          </p>
        )}

        {seats.length > 0 && (
          <button
            type="button"
            onClick={onClear}
            className="mx-auto mt-4 block font-mono text-[10px] tracking-[0.2em] text-white/75 underline underline-offset-4 hover:text-white"
          >
            CLEAR SELECTION
          </button>
        )}
      </div>
    </aside>
  )
}
