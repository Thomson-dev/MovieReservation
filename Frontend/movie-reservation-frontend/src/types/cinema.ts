// Mirrors the Cinema DTOs in the backend (camelCase, as ASP.NET serialises them).

// CinemaResponseDto
export type Cinema = {
  id: string // Guid
  name: string
  city: string
  address: string
  createdAt: string // ISO date string
  // Calculated by the API from the auditoriums table. Optional because POST /api/cinemas
  // responses written before this change didn't include them.
  auditoriumCount?: number
  totalSeats?: number
}

// CreateCinemaRequestDto
export type CreateCinemaRequest = {
  name: string
  city: string
  address: string
}

// AuditoriumResponseDto
export type Auditorium = {
  id: string
  cinemaId: string
  name: string
  totalSeats: number
  createdAt: string
  // Calculated by the API from the seats table.
  vipSeats?: number
}

// CreateAuditoriumRequestDto
export type CreateAuditoriumRequest = {
  name: string
  totalRows: number
  seatsPerRow: number
  vipRows: number
}

// SeatResponseDto
export type Seat = {
  id: string
  rowLabel: string
  seatNumber: number
  seatType: 'Standard' | 'VIP' | 'Accessible'
}
