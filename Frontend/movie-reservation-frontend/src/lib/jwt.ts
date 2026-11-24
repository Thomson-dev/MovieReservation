// Reads the expiry time out of a JWT so the UI can log the user out when it expires.
//
// IMPORTANT: this only *decodes* the token, it does not *verify* it.
// Anyone can edit a JWT in the browser. That's fine here because we only use the expiry
// for convenience; the backend verifies the signature on every request and is the real gatekeeper.
// Never use decoded token data (like a role) to grant access to anything that matters.

export function getTokenExpiry(token: string): number | null {
  try {
    const payloadPart = token.split('.')[1]
    if (!payloadPart) return null

    // JWTs use base64url ("-" and "_" instead of "+" and "/", no padding). atob expects plain base64.
    const base64 = payloadPart.replace(/-/g, '+').replace(/_/g, '/')
    const payload = JSON.parse(atob(base64)) as { exp?: unknown }

    // exp is in seconds since 1970; JavaScript dates use milliseconds.
    return typeof payload.exp === 'number' ? payload.exp * 1000 : null
  } catch {
    return null
  }
}

export function isTokenExpired(token: string): boolean {
  const expiry = getTokenExpiry(token)
  return expiry !== null && expiry <= Date.now()
}
