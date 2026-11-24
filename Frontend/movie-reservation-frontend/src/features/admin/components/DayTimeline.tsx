import { useEffect, useRef } from 'react'
import { addDays, hhmmUtc, minutesBetween } from '../../../lib/utcTime'

export type TimelineSlot = { id: string; title: string; startTime: string; endTime: string }

type DayTimelineProps = {
  day: string // "YYYY-MM-DD" (UTC)
  booked: TimelineSlot[] // screenings already in this auditorium
  draft: TimelineSlot | null // the slot being scheduled
  clashIds: ReadonlySet<string> // booked slots that overlap the draft
}

const DAY = 24 * 60
const TICK = 120 // a gridline every 2 hours

// One UTC day drawn as a horizontal track: booked screenings on the top lane,
// the new slot on the lane below, so you can see at a glance whether they collide.
export function DayTimeline({ day, booked, draft, clashIds }: DayTimelineProps) {
  const dayStart = `${day}T00:00:00Z`
  const toMin = (iso: string) => minutesBetween(dayStart, iso)

  // Show 10:00–24:00 by default (when cinemas run), but stretch to fit anything earlier,
  // or a late show that runs past midnight. Snap to whole ticks so labels land on the grid.
  // Last night's late show (started before 00:00) doesn't stretch the start: it's clipped
  // at the left edge, unless the new slot is itself early enough to need that space.
  const all = draft ? [...booked, draft] : booked
  const startsToday = all.filter((s) => toMin(s.startTime) >= 0)
  const earliest = Math.min(10 * 60, ...startsToday.map((s) => toMin(s.startTime)))
  const latest = Math.max(DAY, ...all.map((s) => Math.min(DAY + 6 * 60, toMin(s.endTime))))
  const from = Math.floor(earliest / TICK) * TICK
  const to = Math.ceil(latest / TICK) * TICK
  const pct = (min: number) => ((Math.min(Math.max(min, from), to) - from) / (to - from)) * 100

  const ticks: number[] = []
  for (let m = from; m <= to; m += TICK) ticks.push(m)

  const nextDay = addDays(day, 1)

  // On a phone only part of the track is visible. Scroll so the new slot is in view
  // (about a third in from the left, so whatever it clashes with on its right shows too).
  // On wide screens nothing overflows, scrollWidth === clientWidth, and this does nothing.
  const scrollRef = useRef<HTMLDivElement>(null)
  const draftLeft = draft ? pct(toMin(draft.startTime)) : null
  useEffect(() => {
    const el = scrollRef.current
    if (!el || draftLeft === null) return
    el.scrollTo({ left: (draftLeft / 100) * el.scrollWidth - el.clientWidth / 3, behavior: 'smooth' })
  }, [draftLeft])

  return (
    // The track needs ~600px to stay readable; on a phone it scrolls inside its own box.
    <div ref={scrollRef} className="overflow-x-auto rounded-md border border-field-border bg-[#0d0d0d]">
      {/* px-6 leaves room for the first/last tick labels, which are centred on their gridline. */}
      <div className="relative h-36 min-w-150 px-6">
        <div className="relative h-full">
          {ticks.map((m) => (
            <div key={m} className="absolute inset-y-0 border-l border-white/[0.07]" style={{ left: `${pct(m)}%` }}>
              <span className="absolute bottom-1.5 -translate-x-1/2 font-mono text-[9px] text-muted">
                {tickLabel(m)}
              </span>
            </div>
          ))}

          {/* Skip screenings entirely outside the visible window (e.g. last night's show ending 01:10). */}
          {booked.filter((s) => toMin(s.endTime) > from && toMin(s.startTime) < to).map((slot) => (
            <Block
              key={slot.id}
              slot={slot}
              lane="top"
              left={pct(toMin(slot.startTime))}
              right={pct(toMin(slot.endTime))}
              tone={clashIds.has(slot.id) ? 'clash' : 'booked'}
              nextDay={nextDay}
            />
          ))}

          {draft && (
            <Block
              slot={{ ...draft, title: `New · ${draft.title}` }}
              lane="bottom"
              left={pct(toMin(draft.startTime))}
              right={pct(toMin(draft.endTime))}
              tone={clashIds.size > 0 ? 'clash' : 'draft'}
              nextDay={nextDay}
            />
          )}
        </div>
      </div>
    </div>
  )
}

// 600 -> "10:00", 1440 -> "24:00", 1560 -> "02:00+1" (next day)
function tickLabel(min: number): string {
  const h = min / 60
  if (h <= 24) return `${String(h).padStart(2, '0')}:00`
  return `${String(h - 24).padStart(2, '0')}:00+1`
}

const toneClass = {
  booked: 'border-white/20 bg-white/10 text-white',
  draft: 'border-signal bg-signal text-black',
  clash: 'border-red-400 bg-red-500/25 text-white ring-1 ring-red-400',
} as const

function Block({ slot, lane, left, right, tone, nextDay }: {
  slot: TimelineSlot
  lane: 'top' | 'bottom'
  left: number
  right: number
  tone: keyof typeof toneClass
  nextDay: string
}) {
  const range = `${hhmmUtc(slot.startTime)}–${hhmmUtc(slot.endTime)}${slot.endTime.slice(0, 10) >= nextDay ? '+1' : ''}`
  return (
    <div
      title={`${slot.title} · ${range} UTC`}
      className={
        'absolute h-10 overflow-hidden rounded-[3px] border px-1.5 py-1 shadow-sm ' +
        (lane === 'top' ? 'top-3 ' : 'top-15 ') +
        toneClass[tone]
      }
      style={{ left: `${left}%`, width: `max(${right - left}%, 3px)` }}
    >
      <p className="truncate font-display text-[11px] leading-tight uppercase">{slot.title}</p>
      <p className="truncate font-mono text-[9px] opacity-80">{range}</p>
    </div>
  )
}
