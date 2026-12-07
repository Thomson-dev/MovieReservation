import { Link, NavLink } from 'react-router'
import { useAuth } from '../../features/auth/hooks/useAuth'
import { Logo } from './Logo'

const navLinkClass = ({ isActive }: { isActive: boolean }) =>
  'relative flex h-11 shrink-0 items-center whitespace-nowrap font-mono text-xs tracking-[0.18em] transition ' +
  'focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-signal ' +
  (isActive
    ? 'text-white after:absolute after:inset-x-0 after:-bottom-px after:h-0.5 after:bg-signal'
    : 'text-muted hover:text-white')

// Login state only changes which links show; it protects nothing (the API does that).
//
// Layout: one flex row that is allowed to wrap.
// - Phones: row 1 = logo + log in/out, row 2 = page links (nav uses order-last + w-full).
// - md and up: everything on one row (logo | links | account).
// md, not sm: the admin version of this row needs ~600px, which is too tight at sm (640px).
export function SiteHeader() {
  const { user, isAdmin, logout } = useAuth()

  return (
    <header className="sticky top-0 z-20 border-b border-white/15 bg-ink/85 backdrop-blur">
      <div className="mx-auto flex max-w-272 flex-wrap items-center justify-between gap-x-8 px-6">
        <Link
          to="/cinemas"
          aria-label="CineSeat home"
          className="flex h-14 shrink-0 items-center focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-signal md:h-16"
        >
          <Logo />
        </Link>

        <nav aria-label="Main" className="order-last flex w-full items-center gap-6 md:order-0 md:ml-auto md:w-auto md:gap-8">
          <NavLink to="/movies" className={navLinkClass}>MOVIES</NavLink>
          <NavLink to="/cinemas" className={navLinkClass}>CINEMAS</NavLink>
          {user && !isAdmin && <NavLink to="/reservations" className={navLinkClass}>MY RESERVATIONS</NavLink>}
          {isAdmin && <NavLink to="/admin" className={navLinkClass}>ADMIN</NavLink>}
        </nav>

        {user ? (
          <div className="flex shrink-0 items-center gap-4">
            <span className="hidden max-w-32 truncate text-sm text-white/80 md:inline">{user.firstName}</span>
            <button
              type="button"
              onClick={logout}
              className="whitespace-nowrap rounded-full border border-white/30 px-4 py-1.5 font-mono text-[11px] tracking-[0.15em] text-white transition hover:border-white focus-visible:outline-2 focus-visible:outline-signal"
            >
              LOG OUT
            </button>
          </div>
        ) : (
          <Link
            to="/login"
            className="shrink-0 whitespace-nowrap rounded-full bg-cream px-4 py-1.5 font-mono text-[11px] font-semibold tracking-[0.15em] text-black transition hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-signal"
          >
            LOG IN
          </Link>
        )}
      </div>
    </header>
  )
}
