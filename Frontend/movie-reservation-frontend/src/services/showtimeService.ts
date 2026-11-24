import { apiRequest } from '../lib/apiClient'
import type { CreateShowtimeRequest, MovieShowtime, Showtime } from '../types/showtime'

// One function per ShowtimesController endpoint.
export const showtimeService = {
  // GET /api/showtimes/cinema/{cinemaId}?date=YYYY-MM-DD -> 200 Showtime[]   (public)
  // Every screening at that cinema starting on that date, earliest first.
  getByCinemaAndDate(cinemaId: string, date: string, signal?: AbortSignal) {
    const query = new URLSearchParams({ date })
    return apiRequest<Showtime[]>(`/api/showtimes/cinema/${encodeURIComponent(cinemaId)}?${query}`, { signal })
  },

  // GET /api/movies/{movieId}/showtimes -> 200 MovieShowtime[] | 404 { message } (unknown movie)   (public)
  // Upcoming screenings of one film at every cinema, next 7 days, earliest first.
  // A movie with nothing scheduled gets 200 and [].
  getByMovie(movieId: string, signal?: AbortSignal) {
    return apiRequest<MovieShowtime[]>(`/api/movies/${encodeURIComponent(movieId)}/showtimes`, { signal })
  },

  // POST /api/showtimes -> 201 Showtime | 400 { message } | 404 { message } | 409 { message } (clash)   (Admin)
  create(request: CreateShowtimeRequest) {
    return apiRequest<Showtime>('/api/showtimes', { method: 'POST', body: request })
  },
}
