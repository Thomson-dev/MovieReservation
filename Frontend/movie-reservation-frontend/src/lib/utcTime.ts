// Small helpers for working in UTC. Showtimes are stored as timestamptz and the admin form
// asks for UTC, so we never let the browser's local time zone sneak in.
// Rule of thumb: build Dates with an explicit "Z", and read them back with getUTC* / toISOString.

const MINUTE = 60_000

// ("2026-12-01", "14:00") -> "2026-12-01T14:00:00Z", or null if either part is missing/invalid.
export function toUtcIso(date: string, time: string): string | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d{2}:\d{2}$/.test(time)) return null
  const iso = `${date}T${time}:00Z`
  return Number.isNaN(Date.parse(iso)) ? null : iso
}

export const addMinutes = (iso: string, minutes: number) => new Date(Date.parse(iso) + minutes * MINUTE).toISOString().replace('.000Z', 'Z')

// "2026-12-01" + 1 -> "2026-12-02" (handles month/year ends).
export function addDays(date: string, days: number): string {
  const d = new Date(`${date}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + days)
  return d.toISOString().slice(0, 10)
}

// Today's date in UTC, as "YYYY-MM-DD".
export const todayUtc = () => new Date().toISOString().slice(0, 10)

// Any ISO string -> "14:00" (UTC).
export const hhmmUtc = (iso: string) => new Date(iso).toISOString().slice(11, 16)

// "2026-12-01" -> "Tue, 01 Dec 2026"
export function longDate(date: string): string {
  return new Date(`${date}T00:00:00Z`).toLocaleDateString('en-GB', {
    weekday: 'short', day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC',
  })
}

// Minutes between two ISO instants.
export const minutesBetween = (fromIso: string, toIso: string) => (Date.parse(toIso) - Date.parse(fromIso)) / MINUTE

// Same overlap rule as ShowtimeRepository: start < otherEnd AND end > otherStart.
// Touching ends (one ends 16:48, next starts 16:48) do NOT overlap.
export const overlaps = (aStart: string, aEnd: string, bStart: string, bEnd: string) =>
  Date.parse(aStart) < Date.parse(bEnd) && Date.parse(aEnd) > Date.parse(bStart)
