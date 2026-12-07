import type { Seat } from '../../../types/cinema'

export type SeatSummary = {
  rows: string[]
  maxPerRow: number
  counts: Record<Seat['seatType'], number>
}

// Groups the flat seat list from the API into rows, sorted A, B, C… and 1, 2, 3…
// The API doesn't promise an order, so we sort here instead of trusting it.
export function groupSeats(seats: Seat[]): { byRow: Map<string, Seat[]>; summary: SeatSummary } {
  const byRow = new Map<string, Seat[]>()
  const counts = { Standard: 0, VIP: 0, Accessible: 0 }
  for (const seat of seats) {
    const row = byRow.get(seat.rowLabel) ?? []
    row.push(seat)
    byRow.set(seat.rowLabel, row)
    counts[seat.seatType] = (counts[seat.seatType] ?? 0) + 1
  }

  const rows = [...byRow.keys()].sort((a, b) => a.length - b.length || a.localeCompare(b))
  const sorted = new Map(rows.map((r) => [r, byRow.get(r)!.sort((a, b) => a.seatNumber - b.seatNumber)]))
  const maxPerRow = Math.max(0, ...[...sorted.values()].map((r) => r.length))
  return { byRow: sorted, summary: { rows, maxPerRow, counts } }
}

// The API has no aisle data, so aisles are a display choice: split each row into
// three blocks (about 20% | 60% | 20%), like most cinemas. Short rows get no aisles.
// Shared by the 2D seat map and the 3D view so both show the same aisles.
export function aislesAfter(seatsPerRow: number): Set<number> {
  if (seatsPerRow < 8) return new Set()
  const side = Math.max(2, Math.round(seatsPerRow * 0.2))
  return new Set([side, seatsPerRow - side])
}
