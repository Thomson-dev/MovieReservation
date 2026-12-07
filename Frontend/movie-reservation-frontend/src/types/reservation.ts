export type ReservedSeat = {
  seatId: string
  rowLabel: string
  seatNumber: number
  seatType: 'Standard' | 'VIP' | 'Accessible'
  price: number
}

export type Reservation = {
  id: string
  showtimeId: string
  movieTitle: string
  cinemaName: string
  auditoriumName: string
  showtimeStartTime: string
  status: 'Confirmed' | 'Cancelled'
  totalPrice: number
  createdAt: string
  cancelledAt: string | null
  seats: ReservedSeat[]
}

export type ReservationAvailability = {
  showtimeId: string
  auditoriumId: string
  movieTitle: string
  cinemaName: string
  auditoriumName: string
  startTime: string
  basePrice: number
  // Price per seat type, calculated by the API (VIP costs more). Use these for totals.
  seatTypePrices: Record<ReservedSeat['seatType'], number>
  confirmedSeatIds: string[]
}

export type CreateReservationRequest = {
  showtimeId: string
  seatIds: string[]
}

export type ReservationCancellation = {
  id: string
  status: 'Cancelled'
  cancelledAt: string
}
