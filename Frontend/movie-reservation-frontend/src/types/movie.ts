// Mirrors the Movie DTOs in the backend (camelCase, as ASP.NET serialises them).

// MovieResponseDto
export type Movie = {
  id: string // Guid
  title: string
  description: string
  durationMinutes: number
  releaseDate: string // DateOnly -> "YYYY-MM-DD"
  posterUrl: string
  backdropUrl: string | null
  trailerUrl: string | null
  rating: string
  genres: string[]
  createdAt: string
}

// CreateMovieRequestDto
export type CreateMovieRequest = {
  title: string
  description: string
  durationMinutes: number
  releaseDate: string // "YYYY-MM-DD", which ASP.NET binds to DateOnly
  posterUrl: string
  backdropUrl: string | null
  trailerUrl: string | null
  rating: string
  genres: string[]
}
