import { useMemo, useState } from 'react'
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router'
import { PublicShell } from '../../../components/layout/PublicShell'
import { ApiError, getErrorMessage } from '../../../lib/apiClient'
import { formatPrice } from '../../../lib/format'
import { useLoad } from '../../../lib/useLoad'
import { cinemaService } from '../../../services/cinemaService'
import { reservationService } from '../../../services/reservationService'
import type { Auditorium, Cinema, Seat } from '../../../types/cinema'
import type { ReservationAvailability } from '../../../types/reservation'
import { useAuth } from '../../auth/hooks/useAuth'
import { useToast } from '../../../components/ui/toast/useToast'
import { SeatMap } from '../components/SeatMap'
import { SeatView3DPanel } from '../components/SeatView3DPanel'
import { groupSeats } from '../components/seatUtils'
import { TicketPanel } from '../components/TicketPanel'

function loadAvailability(key: string, signal: AbortSignal) {
  const [showtimeId] = key.split('|')
  return reservationService.getAvailability(showtimeId, signal)
}

// A UI limit, not a security rule. When reservations exist, the API must enforce its own limit,
// because anyone can skip this page and call the API directly.
const MAX_SEATS = 10

export function SeatPickerPage() {
  const { cinemaId, auditoriumId } = useParams()
  const [searchParams] = useSearchParams()
  const showtimeId = searchParams.get('showtime') ?? undefined
  const location = useLocation()
  const navigate = useNavigate()
  const { user } = useAuth()
  const { showToast } = useToast()
  const cinema = useLoad<Cinema>(cinemaId, cinemaService.getById)
  const auditoriums = useLoad<Auditorium[]>(cinemaId, cinemaService.getAuditoriums)
  const seats = useLoad<Seat[]>(auditoriumId, cinemaService.getSeats)
  const [availabilityVersion, setAvailabilityVersion] = useState(0)
  const availability = useLoad<ReservationAvailability>(
    showtimeId ? `${showtimeId}|${availabilityVersion}` : undefined,
    loadAvailability,
  )

  // Selected seat ids in the order they were picked. Kept only in memory: nothing is reserved yet.
  const [selection, setSelection] = useState<{ showtimeId: string | undefined; seatIds: string[] }>({
    showtimeId,
    seatIds: [],
  })
  const [notice, setNotice] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)
  // The 3D view shows the most recently picked seat, unless the user asked for the overview.
  const [showOverview, setShowOverview] = useState(false)

  const grouped = useMemo(() => (seats.data ? groupSeats(seats.data) : null), [seats.data])
  // Only accept the screen if it belongs to this cinema, so a mismatched URL can't mix venues.
  const screen = auditoriums.data?.find((a) => a.id === auditoriumId)

  const takenIds = useMemo(
    () => new Set(availability.data?.confirmedSeatIds ?? []),
    [availability.data],
  )
  const selectedSet = useMemo(
    () => new Set(
      (selection.showtimeId === showtimeId ? selection.seatIds : [])
        .filter((id) => !takenIds.has(id)),
    ),
    [selection, showtimeId, takenIds],
  )
  const selectedSeats = useMemo(() => {
    if (!grouped) return []
    return [...grouped.byRow.values()].flat().filter((s) => selectedSet.has(s.id)) // map order: A1, A2… B1
  }, [grouped, selectedSet])

  // A Set keeps insertion order, so the last item is the seat picked most recently.
  const lastPickedId = [...selectedSet].at(-1) ?? null
  const viewSeatId = showOverview ? null : lastPickedId

  function toggle(seat: Seat) {
    setNotice(null)
    if (selectedSet.has(seat.id)) {
      setSelection({ showtimeId, seatIds: [...selectedSet].filter((id) => id !== seat.id) })
    } else if (selectedSet.size >= MAX_SEATS) {
      setNotice(`You can pick up to ${MAX_SEATS} seats per booking.`)
    } else {
      setSelection({ showtimeId, seatIds: [...selectedSet, seat.id] })
      setShowOverview(false) // fly to the seat that was just picked
    }
  }

  async function continueToReservation() {
    if (!showtimeId || selectedSeats.length === 0) return
    if (!user) {
      navigate('/login', {
        state: { from: { pathname: location.pathname, search: location.search } },
      })
      return
    }

    setIsSubmitting(true)
    setNotice(null)
    try {
      const reservation = await reservationService.create({
        showtimeId,
        seatIds: selectedSeats.map((seat) => seat.id),
      })
      showToast({ title: 'Reservation confirmed', description: 'Your seats are booked.' })
      navigate('/reservations', { state: { reservationId: reservation.id } })
    } catch (error) {
      setNotice(getErrorMessage(error))
      if (error instanceof ApiError && error.status === 409) {
        setAvailabilityVersion((version) => version + 1)
      }
    } finally {
      setIsSubmitting(false)
    }
  }

  const seatMapError = cinema.error ?? auditoriums.error ?? seats.error
  const isLoading = cinema.isLoading || auditoriums.isLoading || seats.isLoading || availability.isLoading

  if (availability.error) {
    return (
      <PublicShell title="Showtime unavailable">
        <div className="py-24 text-center">
          <h1 className="font-display text-5xl uppercase">Could not load this showtime</h1>
          <p className="mt-3 text-sm text-muted">{getErrorMessage(availability.error)}</p>
          <Link to={`/cinemas/${cinemaId}/showtimes`} className="mt-6 inline-block text-sm font-semibold underline underline-offset-4 hover:text-signal">
            ← Choose another showtime
          </Link>
        </div>
      </PublicShell>
    )
  }

  if (seatMapError || (!isLoading && !screen)) {
    const notFound = !seatMapError || (seatMapError instanceof ApiError && seatMapError.status === 404)
    return (
      <PublicShell title={notFound ? 'Screen not found' : 'Seat map'}>
        <div className="py-24 text-center">
          <h1 className="font-display text-5xl uppercase">{notFound ? 'Screen not found' : 'Could not load seats'}</h1>
          <p className="mt-3 text-sm text-muted">{notFound ? 'This screen does not exist at this venue.' : getErrorMessage(seatMapError)}</p>
          <Link to={cinemaId ? `/cinemas/${cinemaId}` : '/cinemas'} className="mt-6 inline-block text-sm font-semibold underline underline-offset-4 hover:text-signal">
            ← Back to venue
          </Link>
        </div>
      </PublicShell>
    )
  }

  if (isLoading || !cinema.data || !screen || !grouped) {
    return (
      <PublicShell title="Loading seats">
        <div aria-busy="true" className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_300px]">
          <div className="h-[520px] animate-pulse rounded-md bg-white/5" />
          <div className="h-80 animate-pulse rounded-md bg-white/5" />
        </div>
      </PublicShell>
    )
  }

  if (availability.data && availability.data.auditoriumId !== auditoriumId) {
    return (
      <PublicShell title="Showtime does not match">
        <div className="py-24 text-center">
          <h1 className="font-display text-5xl uppercase">Choose seats for the right screen</h1>
          <p className="mt-3 text-sm text-muted">This showtime is not scheduled in this auditorium.</p>
          <Link to={`/cinemas/${cinemaId}/showtimes`} className="mt-6 inline-block text-sm font-semibold underline underline-offset-4 hover:text-signal">
            ← Choose another showtime
          </Link>
        </div>
      </PublicShell>
    )
  }

  const { rows } = grouped.summary
  const vipRows = rows.filter((r) => grouped.byRow.get(r)!.every((s) => s.seatType === 'VIP'))
  const range = (list: string[]) => (list.length > 1 ? `${list[0]}–${list[list.length - 1]}` : list[0])

  return (
    <PublicShell title={`Seats · ${screen.name}`}>
      <nav aria-label="Breadcrumb" className="font-mono text-[11px] tracking-[0.2em] text-muted uppercase">
        <Link to="/cinemas" className="hover:text-white">Cinemas</Link>
        <span className="mx-2">/</span>
        <Link to={`/cinemas/${cinema.data.id}?screen=${screen.id}`} className="hover:text-white">{cinema.data.name}</Link>
        <span className="mx-2">/</span>
        <span className="text-white" aria-current="page">{screen.name}</span>
      </nav>

      <div className="mt-5 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <h1 className="font-display text-[56px] uppercase leading-[0.92] tracking-tight md:text-[88px]">
          Choose<br />your seats
        </h1>
        <p className="font-mono text-[11px] leading-relaxed tracking-[0.15em] text-white/70 uppercase md:text-right">
          {cinema.data.name} — {screen.name}
          <br />
          Rows {range(rows)} · {seats.data!.length} seats{vipRows.length > 0 && ` · VIP rows ${range(vipRows)}`}
          {availability.data && (
            <>
              <br />
              {availability.data.movieTitle} · from {formatPrice(availability.data.basePrice)} per seat
            </>
          )}
        </p>
      </div>

<div className="mt-8 grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_300px]">
        <div className="flex min-w-0 flex-col gap-6">
        <SeatView3DPanel
          byRow={grouped.byRow}
          selectedIds={selectedSet}
          takenIds={takenIds}
          viewSeatId={viewSeatId}
          canViewSeat={lastPickedId !== null}
          movieTitle={availability.data?.movieTitle}
          screenName={screen.name}
          onToggle={toggle}
          onShowOverview={() => setShowOverview(true)}
          onShowSeat={() => setShowOverview(false)}
        />

        <section aria-label="Seat map" className="rounded-md border border-white/15 bg-white/[0.03] px-4 pt-8 pb-6 sm:px-8">
          <SeatMap byRow={grouped.byRow} maxPerRow={grouped.summary.maxPerRow} selectedIds={selectedSet} takenIds={takenIds} onToggle={toggle} />

          <ul className="mt-8 flex flex-wrap justify-center gap-x-6 gap-y-2 border-t border-white/15 pt-5 font-mono text-[10px] tracking-[0.18em] text-white/75">
            <Legend swatch="bg-white/[0.13]" label="STANDARD" />
            {grouped.summary.counts.VIP > 0 && <Legend swatch="bg-signal" label="VIP" />}
            {grouped.summary.counts.Accessible > 0 && <Legend swatch="bg-sky-500/70" label="ACCESSIBLE" />}
            <Legend swatch="bg-cream" label="YOUR PICK" />
          </ul>
        </section>
        </div>

        <div className="lg:sticky lg:top-24">
          <TicketPanel
            screenName={screen.name}
            seats={selectedSeats}
            maxSeats={MAX_SEATS}
            notice={notice}
            startTime={availability.data?.startTime}
            seatTypePrices={availability.data?.seatTypePrices}
            isLoggedIn={user !== null}
            canReserve={user?.role === 'User'}
            isSubmitting={isSubmitting}
            showtimesHref={`/cinemas/${cinemaId}/showtimes`}
            onContinue={continueToReservation}
            onRemove={toggle}
            onClear={() => { setSelection({ showtimeId, seatIds: [] }); setNotice(null) }}
          />
        </div>
      </div>
    </PublicShell>
  )
}

function Legend({ swatch, label }: { swatch: string; label: string }) {
  return (
    <li className="flex items-center gap-2">
      <span className={`size-3 rounded-[3px] ${swatch}`} aria-hidden="true" />
      {label}
    </li>
  )
}
