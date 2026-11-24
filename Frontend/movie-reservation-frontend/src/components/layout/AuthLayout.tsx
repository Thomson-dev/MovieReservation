import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { Logo } from './Logo'

type AuthLayoutProps = {
  title: ReactNode
  children: ReactNode
  // Optional poster for the left panel. Import an image from src/assets and pass it in.
  posterSrc?: string
  // Which part of the poster stays visible when it is cropped to fit the panel,
  // e.g. "object-right" or "object-[70%_center]". Defaults to the centre.
  posterPosition?: string
}

// Shared shell for Login and Register: poster on the left, form on the right.
// On small screens the poster is hidden and the form takes the full width.
export function AuthLayout({
  title,
  children,
  posterSrc,
  posterPosition = 'object-center',
}: AuthLayoutProps) {
  return (
    <div className="flex min-h-svh items-center justify-center md:p-6">
      <div className="grid w-full max-w-6xl overflow-hidden bg-surface md:min-h-[min(820px,calc(100svh-3rem))] md:grid-cols-2 md:rounded-xl">
        {/*
          Two layers, two animations: the wrapper fades in once, the image zooms slowly forever.
          overflow-hidden stops the zoomed image spilling outside the panel.
          motion-safe: only animates if the user hasn't asked their OS to reduce motion.
        */}
        <div className="relative hidden overflow-hidden md:block motion-safe:animate-poster-in">
          {posterSrc ? (
            <img
              src={posterSrc}
              alt=""
              className={`absolute inset-0 size-full object-cover ${posterPosition} motion-safe:animate-ken-burns`}
            />
          ) : (
            <div className="absolute inset-0 bg-linear-to-br from-sky-400 via-sky-700 to-amber-600" />
          )}
        </div>

        <div className="flex min-h-svh flex-col px-6 py-8 sm:px-12 md:min-h-0">
          <Link to="/cinemas" className="mx-auto" aria-label="CineSeat home">
            <Logo />
          </Link>

          <div className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center py-10">
            <h1 className="mb-10 text-center font-display text-5xl leading-none uppercase">{title}</h1>
            {children}
          </div>
        </div>
      </div>
    </div>
  )
}
