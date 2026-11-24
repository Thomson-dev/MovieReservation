import { apiRequest } from '../lib/apiClient'
import type { CreateMovieRequest, Movie } from '../types/movie'

// One function per MoviesController endpoint.
export const movieService = {
  // GET /api/movies -> 200 Movie[]   (public; newest release first)
  getAll(signal?: AbortSignal) {
    return apiRequest<Movie[]>('/api/movies', { signal })
  },

  // GET /api/movies/{id} -> 200 Movie | 404 { message }   (public)
  getById(movieId: string, signal?: AbortSignal) {
    return apiRequest<Movie>(`/api/movies/${encodeURIComponent(movieId)}`, { signal })
  },

  // POST /api/movies -> 201 Movie | 400 | 401 | 403   (Admin)
  create(request: CreateMovieRequest) {
    return apiRequest<Movie>('/api/movies', { method: 'POST', body: request })
  },
}
