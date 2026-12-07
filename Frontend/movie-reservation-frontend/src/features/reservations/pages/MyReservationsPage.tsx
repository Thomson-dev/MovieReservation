import { useState } from 'react'
import { Link } from 'react-router'
import { PublicShell } from '../../../components/layout/PublicShell'
import { getErrorMessage } from '../../../lib/apiClient'
import { formatPrice } from '../../../lib/format'
import { useLoad } from '../../../lib/useLoad'
import { reservationService } from '../../../services/reservationService'
import type { Reservation, ReservationCancellation } from '../../../types/reservation'
import { useAuth } from '../../auth/hooks/useAuth'
import { useToast } from '../../../components/ui/toast/useToast'

const loadReservations = (_key: string, signal: AbortSignal) => reservationService.getMine(signal)

export function MyReservationsPage() {
  const { user } = useAuth()
  const { showToast } = useToast()
  const reservations = useLoad<Reservation[]>(user?.id, loadReservations)
  const [cancellations, setCancellations] = useState<Partial<Record<string, ReservationCancellation>>>({})
  const [cancellingId, setCancellingId] = useState<string | null>(null)

  async function cancelReservation(reservationId: string) {
    setCancellingId(reservationId)
    try {
      const cancellation = await reservationService.cancel(reservationId)
      setCancellations((current) => ({ ...current, [reservationId]: cancellation }))
      showToast({ title: 'Reservation cancelled', description: 'Your seats are available again.' })
    } catch (error) {
      showToast({
        variant: 'error',
        title: 'Could not cancel reservation',
        description: getErrorMessage(error),
      })
    } finally {
      setCancellingId(null)
    }
  }

  return (
    <PublicShell title="My Reservations">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-white/60 pb-8">
        <div>
          <p className="font-mono text-[11px] tracking-[0.2em] text-muted">YOUR BOOKINGS</p>
          <h1 className="mt-2 font-display text-6xl uppercase leading-none md:text-8xl">My reservations</h1>
          <p className="mt-3 text-sm text-muted">Cancel more than 2 hours before the showtime starts.</p>
        </div>
        <Link to="/cinemas" className="text-sm font-semibold underline underline-offset-4 hover:text-signal">
          Find a movie →
        </Link>
      </div>

      {reservations.isLoading ? (
        <div aria-busy="true" className="mt-8 space-y-4">
          <div className="h-36 animate-pulse rounded-md bg-white/5" />
          <div className="h-36 animate-pulse rounded-md bg-white/5" />
        </div>
      ) : reservations.error ? (
        <p role="alert" className="mt-8 rounded-md border border-red-400/40 p-5 text-sm text-red-200">
          Could not load your reservations. {getErrorMessage(reservations.error)}
        </p>
      ) : reservations.data?.length === 0 ? (
        <div className="mt-12 rounded-md border border-dashed border-white/20 px-6 py-14 text-center">
          <p className="font-display text-3xl uppercase">No reservations yet</p>
          <p className="mt-2 text-sm text-muted">Choose a showtime and seats to book your first movie.</p>
        </div>
      ) : (
        <ul className="mt-8 space-y-4">
          {reservations.data?.map((reservation) => {
            const cancellation = cancellations[reservation.id]
            const status = cancellation?.status ?? reservation.status

            return (
              <li key={reservation.id}>
                <article className="rounded-md border border-white/15 bg-white/[0.03] p-5 sm:p-7">
                  <header className="flex flex-wrap items-start justify-between gap-4">
                    <div>
                      <h2 className="font-display text-3xl uppercase">{reservation.movieTitle}</h2>
                      <p className="mt-1 text-sm text-white/75">
                        {reservation.cinemaName} · {reservation.auditoriumName}
                      </p>
                    </div>
                    <span className={
                      'rounded-full border px-3 py-1 font-mono text-[10px] tracking-[0.12em] uppercase ' +
                      (status === 'Confirmed'
                        ? 'border-success/50 text-success'
                        : 'border-white/25 text-muted')
                    }>
                      {status}
                    </span>
                  </header>

                  <dl className="mt-5 grid gap-4 border-t border-white/15 pt-5 sm:grid-cols-3">
                    <div>
                      <dt className="font-mono text-[10px] tracking-[0.15em] text-muted uppercase">Showtime</dt>
                      <dd className="mt-1 text-sm">
                        {new Date(reservation.showtimeStartTime).toLocaleString()}
                      </dd>
                    </div>
                    <div>
                      <dt className="font-mono text-[10px] tracking-[0.15em] text-muted uppercase">Seats</dt>
                      <dd className="mt-1 text-sm">
                        {reservation.seats.map((seat) => `${seat.rowLabel}${seat.seatNumber}`).join(', ')}
                      </dd>
                    </div>
                    <div>
                      <dt className="font-mono text-[10px] tracking-[0.15em] text-muted uppercase">Total</dt>
                      <dd className="mt-1 text-sm">{formatPrice(reservation.totalPrice)}</dd>
                    </div>
                  </dl>
                  {status === 'Confirmed' && (
                    <footer className="mt-5 flex justify-end border-t border-white/15 pt-4">
                      <button
                        type="button"
                        disabled={cancellingId !== null}
                        onClick={() => cancelReservation(reservation.id)}
                        className="rounded-full border border-red-300/50 px-4 py-2 font-mono text-[10px] tracking-[0.12em] text-red-200 transition hover:border-red-200 hover:bg-red-300/10 disabled:cursor-wait disabled:opacity-50"
                      >
                        {cancellingId === reservation.id ? 'CANCELLING…' : 'CANCEL RESERVATION'}
                      </button>
                    </footer>
                  )}
                </article>
              </li>
            )
          })}
        </ul>
      )}
    </PublicShell>
  )
}
