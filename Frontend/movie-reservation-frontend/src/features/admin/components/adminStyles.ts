// Shared admin form styles. Square-ish corners and mono labels set the admin area apart
// from the rounded, customer-facing auth pages.
export const adminLabelClass = 'font-mono text-[11px] uppercase tracking-[0.2em] text-muted'

export const adminInputClass =
  'h-12 w-full rounded-md border border-field-border bg-field px-4 text-[15px] text-white ' +
  'placeholder:text-muted/60 outline-none transition ' +
  'focus:border-signal focus:ring-2 focus:ring-signal/25 ' +
  'aria-[invalid=true]:border-red-400'

export const adminErrorClass = 'text-xs text-red-400'

export const primaryButtonClass =
  'h-12 rounded-full bg-cream px-7 text-sm font-semibold text-black transition ' +
  'hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-signal ' +
  'disabled:cursor-not-allowed disabled:opacity-60'

export const secondaryButtonClass =
  'h-12 rounded-full border border-white/70 px-6 text-sm font-semibold text-white transition ' +
  'hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-signal ' +
  'disabled:cursor-not-allowed disabled:opacity-60'
