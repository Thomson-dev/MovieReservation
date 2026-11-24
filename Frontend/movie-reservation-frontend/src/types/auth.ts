// These mirror the backend DTOs. ASP.NET serialises properties as camelCase,
// so FirstName in C# arrives as firstName in JSON.

export type UserRole = 'Admin' | 'User'

// UserResponseDto
export type User = {
  id: string // Guid
  firstName: string
  lastName: string
  email: string
  role: UserRole
  createdAt: string // DateTime arrives as an ISO date string, not a Date object
}

// LoginRequestDto
export type LoginRequest = {
  email: string
  password: string
}

// RegisterRequestDto
export type RegisterRequest = {
  firstName: string
  lastName: string
  email: string
  password: string
}

// AuthResponseDto
export type AuthResponse = {
  token: string
  user: User
}
