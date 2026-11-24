export function PageHeader({ breadcrumb, title, description }: { breadcrumb: string; title: string; description: string }) {
  return (
    <header className="border-b border-white pb-10">
      <p className="font-mono text-[11px] tracking-[0.2em] text-muted">{breadcrumb}</p>
      <h1 className="mt-2 font-display text-6xl uppercase leading-none tracking-tight md:text-7xl">{title}</h1>
      <p className="mt-5 max-w-md text-[15px] leading-relaxed text-white/85">{description}</p>
    </header>
  )
}
