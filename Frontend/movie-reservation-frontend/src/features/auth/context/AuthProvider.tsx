import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useToast } from '../../../components/ui/toast/useToast'
import { setUnauthorizedHandler } from '../../../lib/apiClient'
import { AUTH_STORAGE_KEY, authStorage, type AuthSession } from '../../../lib/authStorage'
import { getTokenExpiry } from '../../../lib/jwt'
import { authService } from '../../../services/authService'
import type { LoginRequest, RegisterRequest } from '../../../types/auth'
import { AuthContext, type AuthContextValue, type LogoutReason } from './AuthContext'

// setTimeout breaks for delays above ~24.8 days, so cap it.
const MAX_TIMEOUT_MS = 2_147_483_647

export function AuthProvider({ children }: { children: ReactNode }) {
  const { showToast } = useToast()
  // Lazy initial state: read localStorage once on first render, so a page refresh keeps you logged in.
  const [session, setSession] = useState<AuthSession | null>(() => authStorage.load())
  // Why the last session ended. RouteGuards uses it to choose where to send you:
  // you chose to log out -> home page; your session expired -> login, then back to where you were.
  const [logoutReason, setLogoutReason] = useState<LogoutReason | null>(null)

  // A ref mirrors the session so endSession can tell "already logged out" without being
  // re-created on every change. That matters when several requests fail with 401 at once
  // (the showtime page fires three): only the first one logs out and shows a toast.
  const sessionRef = useRef(session)
  useEffect(() => {
    sessionRef.current = session
  }, [session])

  const endSession = useCallback(
    (reason: LogoutReason) => {
      if (!sessionRef.current) return
      sessionRef.current = null
      authStorage.clear()
      setSession(null)
      setLogoutReason(reason)

      if (reason === 'expired') {
        showToast({ variant: 'error', title: 'Your session has expired', description: 'Log in again to continue.' })
      } else {
        showToast({ title: 'You are logged out', description: 'See you at the movies.' })
      }
    },
    [showToast],
  )

  const logout = useCallback(() => endSession('user'), [endSession])

  const login = useCallback(async (request: LoginRequest) => {
    const response = await authService.login(request)
    const newSession: AuthSession = { token: response.token, user: response.user }
    authStorage.save(newSession)
    setSession(newSession)
    setLogoutReason(null)
    return response.user
  }, [])

  const register = useCallback(
    async (request: RegisterRequest) => {
      // The register endpoint returns the user but no token, so log in right after.
      await authService.register(request)
      return login({ email: request.email, password: request.password })
    },
    [login],
  )

  // If any authenticated request comes back 401, the token is no longer valid.
  useEffect(() => {
    setUnauthorizedHandler(() => endSession('expired'))
    return () => setUnauthorizedHandler(null)
  }, [endSession])

  // Log out automatically at the moment the token expires.
  useEffect(() => {
    if (!session) return
    const expiry = getTokenExpiry(session.token)
    if (expiry === null) return

    const delay = Math.min(Math.max(expiry - Date.now(), 0), MAX_TIMEOUT_MS)
    const timeoutId = window.setTimeout(() => endSession('expired'), delay)
    return () => window.clearTimeout(timeoutId)
  }, [session, endSession])

  // Keep tabs in sync: logging out in one tab logs out the others.
  // The "storage" event only fires in *other* tabs, never the one that made the change.
  useEffect(() => {
    function handleStorage(event: StorageEvent) {
      if (event.key !== AUTH_STORAGE_KEY) return
      const next = authStorage.load()
      if (!next && sessionRef.current) {
        // Storage is already cleared by the other tab; just update this one and say why.
        sessionRef.current = null
        setSession(null)
        setLogoutReason('user')
        showToast({ title: 'You are logged out', description: 'You logged out in another tab.' })
      } else {
        setSession(next)
        if (next) setLogoutReason(null)
      }
    }
    window.addEventListener('storage', handleStorage)
    return () => window.removeEventListener('storage', handleStorage)
  }, [showToast])

  // useMemo: without it, every render creates a new object and re-renders every useAuth() consumer.
  const value = useMemo<AuthContextValue>(
    () => ({
      user: session?.user ?? null,
      isAuthenticated: session !== null,
      // For showing/hiding UI only. The backend must still check the role on every admin endpoint.
      isAdmin: session?.user.role === 'Admin',
      logoutReason,
      login,
      register,
      logout,
    }),
    [session, logoutReason, login, register, logout],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
