import type { ReactNode } from 'react'

// One row of an admin form: title + description on the left, fields on the right.
export function FormSection({ title, description, children }: { title: string; description: string; children: ReactNode }) {
  return (
    // grid-cols-1 = minmax(0, 1fr): on phones the column can't be pushed wider than the screen
    // by wide content (the timeline, the JSON preview); that content scrolls in its own box instead.
    <section className="grid grid-cols-1 gap-6 border-b border-white/10 py-8 md:grid-cols-[minmax(0,1fr)_minmax(0,2.75fr)] md:gap-12">
      <div>
        <h2 className="font-display text-2xl uppercase tracking-wide">{title}</h2>
        <p className="mt-2 max-w-48 text-sm leading-relaxed text-muted">{description}</p>
      </div>
      <div>{children}</div>
    </section>
  )
}
