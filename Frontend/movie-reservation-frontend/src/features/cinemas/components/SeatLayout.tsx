import type { Seat } from '../../../types/cinema'
import type { SeatSummary } from './seatUtils'

const seatColour: Record<Seat['seatType'], string> = {
  Standard: 'bg-white/20',
  VIP: 'bg-signal',
  Accessible: 'bg-sky-400',
}

export function SeatLayout({ byRow, maxPerRow }: { byRow: Map<string, Seat[]>; maxPerRow: number }) {
  return (
    <div className="mx-auto w-full max-w-[520px]">
      {/* The screen: a glowing line at the top. */}
      <div className="mx-auto mb-6 h-[2px] w-[90%] bg-white/80 shadow-[0_6px_24px_rgba(255,255,255,0.25)]" />

      {/* One grid column per seat, sized to fit the panel, so 50-seat rows shrink instead of overflowing. */}
      <div
        role="img"
        aria-label={`Seat layout: ${byRow.size} rows, up to ${maxPerRow} seats per row`}
        className="grid items-center gap-[3px]"
        style={{ gridTemplateColumns: `1.25rem repeat(${maxPerRow}, minmax(4px, 18px)) 1.25rem` }}
      >
        {[...byRow.entries()].map(([label, seats]) => (
          <Row key={label} label={label} seats={seats} maxPerRow={maxPerRow} />
        ))}
      </div>
    </div>
  )
}

function Row({ label, seats, maxPerRow }: { label: string; seats: Seat[]; maxPerRow: number }) {
  const rowLabel = <span className="text-center font-mono text-[10px] text-muted">{label}</span>
  return (
    <>
      {rowLabel}
      {seats.map((seat) => (
        <span
          key={seat.id}
          title={`${seat.rowLabel}${seat.seatNumber} · ${seat.seatType}`}
          className={`aspect-square rounded-t-[4px] rounded-b-[2px] ${seatColour[seat.seatType]}`}
        />
      ))}
      {/* Pad short rows so the right-hand label still lines up. */}
      {Array.from({ length: maxPerRow - seats.length }, (_, i) => <span key={`gap-${i}`} />)}
      {rowLabel}
    </>
  )
}

export function SeatLegend({ counts }: { counts: SeatSummary['counts'] }) {
  return (
    <ul className="flex flex-wrap gap-x-5 gap-y-1 font-mono text-[11px] text-white/75">
      {(Object.keys(counts) as Seat['seatType'][])
        .filter((type) => counts[type] > 0)
        .map((type) => (
          <li key={type} className="flex items-center gap-1.5">
            <span className={`size-2.5 rounded-[2px] ${seatColour[type]}`} aria-hidden="true" />
            {type} {counts[type]}
          </li>
        ))}
    </ul>
  )
}
