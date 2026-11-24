import { authStorage } from './authStorage'

// Empty by default: in development, requests go to "/api/..." on the Vite dev server,
// which proxies them to ASP.NET (see vite.config.ts). In production, set VITE_API_BASE_URL.
const BASE_URL: string = import.meta.env.VITE_API_BASE_URL ?? ''

// One error type for every failed request, so components only need to handle one shape.
export class ApiError extends Error {
  readonly status: number // 0 means the request never reached the server
  readonly fieldErrors: Record<string, string[]>

  constructor(status: number, message: string, fieldErrors: Record<string, string[]> = {}) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.fieldErrors = fieldErrors
  }
}

// Called when an authenticated request gets 401 (token expired or revoked).
// AuthProvider registers logout() here. apiClient can't import AuthProvider directly,
// because apiClient is plain TypeScript and must not depend on React.
let handleUnauthorized: (() => void) | null = null

export function setUnauthorizedHandler(handler: (() => void) | null) {
  handleUnauthorized = handler
}

type HttpMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'

type RequestOptions = {
  method?: HttpMethod
  body?: unknown
  signal?: AbortSignal
  // Send the JWT? True by default. Login and register set it to false.
  auth?: boolean
}

export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { method = 'GET', body, signal, auth = true } = options

  const headers: Record<string, string> = { Accept: 'application/json' }
  if (body !== undefined) headers['Content-Type'] = 'application/json'

  const token = auth ? authStorage.getToken() : null
  if (token) headers.Authorization = `Bearer ${token}`

  let response: Response
  try {
    response = await fetch(`${BASE_URL}${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      signal,
    })
  } catch (error) {
    // Let cancelled requests through untouched so callers can ignore them.
    if (error instanceof DOMException && error.name === 'AbortError') throw error
    throw new ApiError(0, 'Could not reach the server. Check that the API is running and try again.')
  }

  if (!response.ok) {
    // Only log out if we actually sent a token. A 401 from /login just means "wrong password".
    if (response.status === 401 && token) handleUnauthorized?.()
    throw await toApiError(response)
  }

  // 204 No Content (and empty 201s) have no body to parse.
  const text = await response.text()
  return (text ? JSON.parse(text) : undefined) as T
}

// The backend returns errors in two shapes:
//   1. Your controllers:           { "message": "Invalid email or password." }
//   2. ASP.NET model validation:   { "title": "...", "errors": { "Email": ["..."] } }  (ProblemDetails)
async function toApiError(response: Response): Promise<ApiError> {
  let data: { message?: string; title?: string; errors?: Record<string, string[]> } = {}
  try {
    data = await response.json()
  } catch {
    // Body wasn't JSON (or was empty). Fall back to a message based on the status code.
  }

  const fieldErrors: Record<string, string[]> = {}
  for (const [key, messages] of Object.entries(data.errors ?? {})) {
    // "Email" -> "email" so keys match our camelCase form field names.
    const field = key.charAt(0).toLowerCase() + key.slice(1)
    fieldErrors[field] = messages
  }

  const message = data.message ?? data.title ?? defaultMessage(response.status)
  return new ApiError(response.status, message, fieldErrors)
}

function defaultMessage(status: number): string {
  if (status === 401) return 'You need to log in to do that.'
  if (status === 403) return 'You do not have permission to do that.'
  if (status === 404) return 'We could not find what you were looking for.'
  if (status >= 500) return 'Something went wrong on our side. Please try again.'
  return 'The request failed. Please try again.'
}

// Turns anything thrown into a message that's safe to show the user.
export function getErrorMessage(error: unknown): string {
  if (error instanceof ApiError) return error.message
  return 'Something unexpected went wrong. Please try again.'
}
