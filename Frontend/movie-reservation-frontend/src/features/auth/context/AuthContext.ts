import { createContext } from 'react'
import type { LoginRequest, RegisterRequest, User } from '../../../types/auth'

// 'user' = they clicked Log out (here or in another tab). 'expired' = the token ran out or the API said 401.
export type LogoutReason = 'user' | 'expired'

export type AuthContextValue = {
  user: User | null
  isAuthenticated: boolean
  isAdmin: boolean
  // Why the last session ended; null while logged in or before any logout.
  logoutReason: LogoutReason | null
  login: (request: LoginRequest) => Promise<User>
  // Registers, then logs the new user straight in.
  register: (request: RegisterRequest) => Promise<User>
  logout: () => void
}

// null default: if a component uses this outside <AuthProvider>, useAuth throws a clear error
// instead of silently getting a fake "logged out" value.
export const AuthContext = createContext<AuthContextValue | null>(null)
