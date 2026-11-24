// A form-level error banner (e.g. "Invalid email or password.").
// role="alert" makes screen readers announce it as soon as it appears.
export function FormAlert({ message }: { message: string }) {
  return (
    <p role="alert" className="rounded-2xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-300">
      {message}
    </p>
  )
}
