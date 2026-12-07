import { apiRequest } from '../lib/apiClient'
import type {
  CreateReservationRequest,
  Reservation,
  ReservationAvailability,
  ReservationCancellation,
} from '../types/reservation'

export const reservationService = {
  // GET /api/reservations/showtimes/{showtimeId}/availability -> 200 availability | 404
  getAvailability(showtimeId: string, signal?: AbortSignal) {
    return apiRequest<ReservationAvailability>(
      `/api/reservations/showtimes/${encodeURIComponent(showtimeId)}/availability`,
      { signal },
    )
  },

  // POST /api/reservations -> 201 reservation | 400 invalid request | 404 unknown showtime | 409 seat conflict
  create(request: CreateReservationRequest) {
    return apiRequest<Reservation>('/api/reservations', { method: 'POST', body: request })
  },

  // GET /api/reservations -> 200 Reservation[] for the current customer
  getMine(signal?: AbortSignal) {
    return apiRequest<Reservation[]>('/api/reservations', { signal })
  },

  // POST /api/reservations/{id}/cancel -> 200 cancellation | 403 not owner | 404 | 409 outside the allowed window
  cancel(reservationId: string) {
    return apiRequest<ReservationCancellation>(
      `/api/reservations/${encodeURIComponent(reservationId)}/cancel`,
      { method: 'POST' },
    )
  },
}
