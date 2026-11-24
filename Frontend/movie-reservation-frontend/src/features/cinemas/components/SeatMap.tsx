import { useEffect, useRef, type ReactNode } from 'react'
import type { Seat } from '../../../types/cinema'

// The API has no aisle data, so aisles are a display choice: split each row into
// three blocks (about 20% | 60% | 20%), like most cinemas. Short rows get no aisles.
function aislesAfter(seatsPerRow: number): Set<number> {
  if (seatsPerRow < 8) return new Set()
  const side = Math.max(2, Math.round(seatsPerRow * 0.2))
  return new Set([side, seatsPerRow - side])
}

type SeatMapProps = {
  byRow: Map<string, Seat[]>
  maxPerRow: number
  selectedIds: ReadonlySet<string>
  // Seats already booked for this showtime. Empty until reservations exist in the backend.
  takenIds?: ReadonlySet<string>
  onToggle: (seat: Seat) => void
}

export function SeatMap({ byRow, maxPerRow, selectedIds, takenIds = new Set(), onToggle }: SeatMapProps) {
  const aisles = aislesAfter(maxPerRow)
  const showNumbers = maxPerRow <= 24 // past this the buttons are too small for numbers
  const rows = [...byRow.entries()]

  // On a narrow phone a wide row is bigger than the box, so the map scrolls sideways.
  // Start the scroll in the middle: the centre block is where most people want to sit.
  // When the map fits, scrollWidth === clientWidth and this sets scrollLeft to 0 (no-op).
  const scrollRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = scrollRef.current
    if (el) el.scrollLeft = (el.scrollWidth - el.clientWidth) / 2
  }, [maxPerRow])

  return (
    <div className="w-full">
      {/* The screen: a curved glowing line. */}
      <div className="mx-auto w-[78%]" aria-hidden="true">
        <svg viewBox="0 0 400 24" className="w-full drop-shadow-[0_6px_14px_rgba(255,255,255,0.25)]">
          <path d="M2 20 Q200 -6 398 20" fill="none" stroke="white" strokeWidth="2.5" strokeLinecap="round" />
        </svg>
      </div>
      <p className="mt-3 mb-8 text-center font-mono text-[10px] tracking-[0.3em] text-muted">SCREEN THIS WAY</p>

      {/*
        Outer div = the scroll box (only the map scrolls, never the page).
        Inner div: w-max = as wide as the rows need; min-w-full = but at least the box width,
        so on big screens the seats can still grow to fill it.
        p-1 / -mx-1: room for the focus outline, which overflow-x-auto would otherwise clip.
      */}
      <div ref={scrollRef} className="-mx-1 overflow-x-auto">
      <div className="flex w-max min-w-full flex-col gap-1.5 p-1 sm:gap-2" role="group" aria-label="Seats">
        {rows.map(([label, seats], i) => {
          const isVipRow = seats.every((s) => s.seatType === 'VIP')
          const prevWasVip = i > 0 && rows[i - 1][1].every((s) => s.seatType === 'VIP')
          return (
            <div key={label}>
              {isVipRow && !prevWasVip && i > 0 && (
                <div className="my-3 flex items-center gap-3" aria-hidden="true">
                  <span className="h-px flex-1 bg-white/15" />
                  <span className="font-mono text-[10px] tracking-[0.25em] text-signal">VIP</span>
                  <span className="h-px flex-1 bg-white/15" />
                </div>
              )}
              <div className="flex items-center gap-1 sm:gap-1.5">
                <RowLabel label={label} side="left" />
                <div className="flex flex-1 justify-center gap-1 sm:gap-1.5">
                  {seats.map((seat) => (
                    <SeatSlot key={seat.id} withAisle={aisles.has(seat.seatNumber)}>
                      <SeatButton
                        seat={seat}
                        isSelected={selectedIds.has(seat.id)}
                        isTaken={takenIds.has(seat.id)}
                        showNumber={showNumbers}
                        onToggle={onToggle}
                      />
                    </SeatSlot>
                  ))}
                </div>
                <RowLabel label={label} side="right" />
              </div>
            </div>
          )
        })}
      </div>
      </div>
    </div>
  )
}

// sticky: when the map is scrolled sideways on a phone, the row letters stay pinned to the
// edges of the scroll box instead of scrolling out of view. The solid background
// (= the seat-map panel colour: white 3% over ink) stops seats showing through underneath.
function RowLabel({ label, side }: { label: string; side: 'left' | 'right' }) {
  return (
    <span
      className={'sticky z-10 flex w-5 shrink-0 items-center justify-center self-stretch bg-[#111111] font-mono text-[10px] text-muted ' + (side === 'left' ? 'left-0' : 'right-0')}
      aria-hidden="true"
    >
      {label}
    </span>
  )
}

function SeatSlot({ withAisle, children }: { withAisle: boolean; children: ReactNode }) {
  return (
    // min-w-6 (24px) keeps every seat big enough to tap; max-w-9 stops them getting huge on desktop.
    <div className={'flex min-w-6 flex-1 basis-0 max-w-9 ' + (withAisle ? 'mr-3 sm:mr-6' : '')}>{children}</div>
  )
}

function SeatButton({ seat, isSelected, isTaken, showNumber, onToggle }: {
  seat: Seat; isSelected: boolean; isTaken: boolean; showNumber: boolean; onToggle: (seat: Seat) => void
}) {
  const base = 'flex aspect-square w-full min-w-0 items-center justify-center rounded-[5px] font-mono text-[9px] transition sm:text-[10px] ' +
    'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white '
  const look = isTaken
    ? 'cursor-not-allowed bg-white/[0.04] text-white/20'
    : isSelected
      ? 'bg-cream text-black shadow-[0_0_0_2px_rgba(243,239,230,0.25)]'
      : seat.seatType === 'VIP'
        ? 'bg-signal text-black/75 hover:brightness-110'
        : seat.seatType === 'Accessible'
          ? 'bg-sky-500/70 text-white hover:bg-sky-400'
          : 'bg-white/[0.13] text-white/70 hover:bg-white/25 hover:text-white'

  return (
    <button
      type="button"
      disabled={isTaken}
      aria-pressed={isSelected}
      aria-label={`Row ${seat.rowLabel}, seat ${seat.seatNumber}, ${seat.seatType}${isTaken ? ', taken' : ''}`}
      onClick={() => onToggle(seat)}
      className={base + look}
    >
      {/* Seats are never smaller than 24px now, so the number fits on phones too. */}
      {isSelected ? <CheckIcon /> : isTaken ? '×' : showNumber ? seat.seatNumber : null}
    </button>
  )
}

function CheckIcon() {
  return (
    <svg viewBox="0 0 24 24" className="size-3/5 max-w-3.5" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="m5 12 5 5 9-10" />
    </svg>
  )
}
