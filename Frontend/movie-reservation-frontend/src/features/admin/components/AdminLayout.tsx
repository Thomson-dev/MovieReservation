import { Link, NavLink, Outlet } from 'react-router'
import { useAuth } from '../../auth/hooks/useAuth'

// Small outlined pill, big enough to tap on a phone (h-9 = 36px).
// The desktop sidebar leaves ~90px per button, so: compact sans text, no wrapping (whitespace-nowrap),
// and flex-1 so the two buttons share the row equally.
const accountButtonClass =
  'flex h-9 flex-1 items-center justify-center whitespace-nowrap rounded-full border border-white/25 px-3 text-xs font-medium ' +
  'text-white/85 transition hover:border-white hover:text-white ' +
  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-signal'

const navGroups = [
  {
    heading: 'VENUES',
    items: [
      { to: '/admin/venues/new', label: 'New venue' },
      { to: '/admin/auditoriums/new', label: 'Add auditorium' },
    ],
  },
  {
    heading: 'PROGRAMMING',
    items: [
      { to: '/admin/movies/new', label: 'Add movie' },
      { to: '/admin/showtimes/new', label: 'Schedule screening' },
    ],
  },
]

export function AdminLayout() {
  const { user, logout } = useAuth()

  return (
    <div className="min-h-svh bg-ink text-white md:grid md:grid-cols-[220px_minmax(0,1fr)]">
      <aside className="flex flex-col border-b border-white/10 px-4 py-6 md:sticky md:top-0 md:h-svh md:border-r md:border-b-0">
        <div className="flex items-center gap-3 px-1">
          <span className="size-[18px] rounded-full bg-signal" aria-hidden="true" />
          <span className="font-display text-xl tracking-wide">CINESEAT</span>
          <span className="rounded-sm bg-signal px-1.5 py-0.5 font-mono text-[9px] tracking-[0.15em] text-black">ADMIN</span>
        </div>

        {navGroups.map((group, i) => (
          <div key={group.heading} className={i === 0 ? 'mt-10' : 'mt-8'}>
            <p className="px-1 font-mono text-[10px] tracking-[0.25em] text-muted">{group.heading}</p>
            <nav className="mt-3 flex flex-col gap-1">
              {group.items.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  className={({ isActive }) =>
                    'flex items-center justify-between rounded-md px-3 py-3 text-sm transition ' +
                    (isActive ? 'bg-white/10 font-semibold text-white' : 'text-white/80 hover:bg-white/5 hover:text-white')
                  }
                >
                  {({ isActive }) => (
                    <>
                      {item.label}
                      {isActive && <span className="size-1.5 rounded-full bg-signal" aria-hidden="true" />}
                    </>
                  )}
                </NavLink>
              ))}
            </nav>
          </div>
        ))}

        {/* Shown at every size: on phones it sits under the nav, on desktop at the bottom of the sidebar. */}
        <div className="mt-8 border-t border-white/10 px-1 pt-4 md:mt-auto">
          <p className="truncate text-sm">{user?.firstName} {user?.lastName}</p>
          <p className="truncate text-xs text-muted">{user?.email}</p>
          <div className="mt-4 flex items-center gap-2">
            <Link to="/cinemas" className={accountButtonClass}>
              View site
            </Link>
            <button type="button" onClick={logout} className={accountButtonClass}>
              Log out
            </button>
          </div>
        </div>
      </aside>

      <main className="px-6 py-8 md:px-12">
        <div className="max-w-[936px]">
          <Outlet />
        </div>
      </main>
    </div>
  )
}
