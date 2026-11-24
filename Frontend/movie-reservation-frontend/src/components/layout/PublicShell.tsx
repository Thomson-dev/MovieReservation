import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { Logo } from './Logo'
import { SiteHeader } from './SiteHeader'

// Worked out once when the app loads, not on every render.
const YEAR = new Date().getFullYear()

// Header + centred content + footer for every public page.
// `title` sets the browser tab text (React 19 moves <title> into <head> for us).
export function PublicShell({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="flex min-h-svh flex-col bg-ink text-white">
      <title>{`${title} · CineSeat`}</title>
      <SiteHeader />
      <main className="mx-auto w-full max-w-272 flex-1 px-6 pt-12 pb-24">{children}</main>
      <footer className="border-t border-white/15">
        <div className="mx-auto flex max-w-272 flex-col gap-4 px-6 py-8 sm:flex-row sm:items-center sm:justify-between">
          <Link to="/cinemas" aria-label="CineSeat home">
            <Logo />
          </Link>
          <p className="font-mono text-[11px] tracking-[0.15em] text-muted">
            © {YEAR} CINESEAT · BOOK THE SEAT, NOT THE QUEUE
          </p>
        </div>
      </footer>
    </div>
  )
}
