import { Navigate, Outlet, useLocation } from 'react-router'
import type { UserRole } from '../../../types/auth'
import { useAuth } from '../hooks/useAuth'

type RedirectState = { from?: { pathname: string; search: string } }

// Wrap routes that need a logged-in user (optionally with a specific role).
// These guards are for user experience only: hiding a page does not secure it.
// The API must reject unauthorised requests itself, because anyone can call it directly.
export function RequireAuth({ role }: { role?: UserRole }) {
  const { user, logoutReason } = useAuth()
  const location = useLocation()

  if (!user) {
    // They just chose to log out: a login form would be odd, take them home.
    if (logoutReason === 'user') return <Navigate to="/" replace />
    // Never logged in, or the session expired: log in, then come back to this page.
    return <Navigate to="/login" replace state={{ from: location } satisfies RedirectState} />
  }
  if (role && user.role !== role) {
    return <Navigate to="/" replace />
  }
  return <Outlet />
}

// Wrap login/register: a logged-in user has no reason to see them.
// This is also what moves the user on after a successful login or register:
// the auth state changes, this re-renders, and redirects.
export function GuestOnly() {
  const { user } = useAuth()
  const location = useLocation()

  if (user) {
    const from = (location.state as RedirectState | null)?.from
    const destination = from ? `${from.pathname}${from.search}` : '/'
    return <Navigate to={destination} replace />
  }
  return <Outlet />
}
