// The brand mark, used in every header so the name and look never drift apart again.
export function Logo({ size = 'md' }: { size?: 'md' | 'lg' }) {
  return (
    <span className="flex items-center gap-2.5">
      <span className={(size === 'lg' ? 'size-4' : 'size-3.5') + ' rounded-full bg-signal'} aria-hidden="true" />
      <span className={(size === 'lg' ? 'text-2xl' : 'text-xl') + ' font-display tracking-wide text-white'}>CINESEAT</span>
    </span>
  )
}
