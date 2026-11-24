// Mirrors the Showtime DTOs in the backend (camelCase, as ASP.NET serialises them).

// ShowtimeResponseDto
export type Showtime = {
  id: string
  movieId: string
  movieTitle: string
  posterUrl: string
  auditoriumId: string
  auditoriumName: string
  startTime: string // ISO 8601 in UTC, e.g. "2026-12-01T14:00:00Z"
  endTime: string // computed by the server: start + runtime + cleaning buffer
  basePrice: number
}

// CreateShowtimeRequestDto. No endTime: the server computes it, so a client can't send a wrong one.
export type CreateShowtimeRequest = {
  movieId: string
  auditoriumId: string
  startTime: string // ISO 8601 with "Z", so ASP.NET binds it as a UTC DateTime
  basePrice: number
}

// MovieShowtimeResponseDto: one row of GET /api/movies/{movieId}/showtimes,
// a screening of that movie with where it plays.
export type MovieShowtime = {
  id: string
  cinemaId: string
  cinemaName: string
  auditoriumId: string
  auditoriumName: string
  startTime: string // ISO 8601, UTC
  endTime: string
  basePrice: number
}
