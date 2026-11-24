import { apiRequest } from '../lib/apiClient'
import type { AuthResponse, LoginRequest, RegisterRequest, User } from '../types/auth'

// One function per AuthController endpoint. Components never build URLs themselves.
// Later: movieService.ts, showtimeService.ts, reservationService.ts follow the same pattern.

export const authService = {
  // POST /api/auth/login -> 200 { token, user } | 401 { message }
  login(request: LoginRequest) {
    return apiRequest<AuthResponse>('/api/auth/login', { method: 'POST', body: request, auth: false })
  },

  // POST /api/auth/register -> 201 user (no token) | 409 { message } | 400 validation errors
  register(request: RegisterRequest) {
    return apiRequest<User>('/api/auth/register', { method: 'POST', body: request, auth: false })
  },
}
