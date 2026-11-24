import { apiRequest } from '../lib/apiClient'
import type { Auditorium, Cinema, CreateAuditoriumRequest, CreateCinemaRequest, Seat } from '../types/cinema'

// One function per CinemasController endpoint.
export const cinemaService = {
  // GET /api/cinemas -> 200 Cinema[]   (public)
  getAll(signal?: AbortSignal) {
    return apiRequest<Cinema[]>('/api/cinemas', { signal })
  },

  // GET /api/cinemas/{id} -> 200 Cinema | 404 { message }   (public)
  getById(cinemaId: string, signal?: AbortSignal) {
    return apiRequest<Cinema>(`/api/cinemas/${encodeURIComponent(cinemaId)}`, { signal })
  },

  // GET /api/cinemas/{id}/auditoriums -> 200 Auditorium[] | 404 { message }   (public)
  getAuditoriums(cinemaId: string, signal?: AbortSignal) {
    return apiRequest<Auditorium[]>(`/api/cinemas/${encodeURIComponent(cinemaId)}/auditoriums`, { signal })
  },

  // POST /api/cinemas -> 201 Cinema | 401 | 403   (Admin)
  create(request: CreateCinemaRequest) {
    return apiRequest<Cinema>('/api/cinemas', { method: 'POST', body: request })
  },

  // POST /api/cinemas/{id}/auditoriums -> 201 Auditorium | 400 { message } | 404 { message }   (Admin)
  createAuditorium(cinemaId: string, request: CreateAuditoriumRequest) {
    return apiRequest<Auditorium>(`/api/cinemas/${encodeURIComponent(cinemaId)}/auditoriums`, {
      method: 'POST',
      body: request,
    })
  },

  // GET /api/cinemas/auditoriums/{auditoriumId}/seats -> 200 Seat[]   (public)
  getSeats(auditoriumId: string, signal?: AbortSignal) {
    return apiRequest<Seat[]>(`/api/cinemas/auditoriums/${encodeURIComponent(auditoriumId)}/seats`, { signal })
  },
}
