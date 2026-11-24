// "6" -> "06", for the numbered lists and counts in the design.
export const pad = (n: number) => String(n).padStart(2, '0')

// Addresses are often typed with the city already at the end ("E-Centre, Yaba, Lagos").
// Only add the city when it isn't there, so we never show "Lagos, Lagos".
export function formatAddress(address: string, city: string): string {
  const endsWithCity = address.trim().toLowerCase().endsWith(city.trim().toLowerCase())
  return endsWithCity ? address : `${address}, ${city}`
}

// 148 -> "2h 28m", 45 -> "45m"
export function formatRuntime(minutes: number): string {
  const h = Math.floor(minutes / 60)
  const m = minutes % 60
  return h === 0 ? `${m}m` : `${h}h ${pad(m)}m`
}

// "2010-07-16" -> "2010". Read straight from the string: new Date("2010-01-01")
// is UTC midnight, which some time zones would show as 31 Dec 2009.
export const releaseYear = (releaseDate: string) => releaseDate.slice(0, 4)

// "2010-07-16" -> "16 Jul 2010". Parsed as UTC and shown in UTC, so it never shifts a day.
export function formatReleaseDate(releaseDate: string): string {
  return new Date(`${releaseDate}T00:00:00Z`).toLocaleDateString('en-GB', {
    day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC',
  })
}

// 20000 -> "20,000.00"
export const formatPrice = (amount: number) =>
  amount.toLocaleString('en-NG', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
