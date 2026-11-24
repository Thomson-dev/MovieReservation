import type { User } from '../types/auth'
import { isTokenExpired } from './jwt'

// Everything that touches localStorage for auth lives here, so if we ever switch
// storage (e.g. to an httpOnly cookie) only this file changes.

export const AUTH_STORAGE_KEY = 'filmax.auth'

export type AuthSession = {
  token: string
  user: User
}

function load(): AuthSession | null {
  try {
    const raw = localStorage.getItem(AUTH_STORAGE_KEY)
    if (!raw) return null

    const session = JSON.parse(raw) as AuthSession
    if (!session.token || !session.user || isTokenExpired(session.token)) {
      clear()
      return null
    }
    return session
  } catch {
    // Corrupt JSON, or storage blocked (e.g. some private-browsing modes).
    return null
  }
}

function save(session: AuthSession) {
  try {
    localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(session))
  } catch {
    // If storage is unavailable the user stays logged in until they refresh. Acceptable.
  }
}

function clear() {
  try {
    localStorage.removeItem(AUTH_STORAGE_KEY)
  } catch {
    // Nothing to do.
  }
}

function getToken(): string | null {
  return load()?.token ?? null
}

export const authStorage = { load, save, clear, getToken }
