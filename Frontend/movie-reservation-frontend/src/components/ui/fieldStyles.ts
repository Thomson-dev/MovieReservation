// Shared by TextField and PasswordField so both inputs always look identical.
export const fieldLabelClass = 'text-xs text-muted'

// aria-[invalid=true]: styles the input red when it has aria-invalid="true",
// so the visual error state and the screen-reader error state can never disagree.
export const fieldInputClass =
  'h-11 w-full rounded-full border border-field-border bg-field px-4 text-sm text-white ' +
  'placeholder:text-muted/70 outline-none transition ' +
  'focus:border-accent focus:ring-2 focus:ring-accent/30 ' +
  'aria-[invalid=true]:border-red-400'

export const fieldErrorClass = 'pl-4 text-xs text-red-400'
