export default function PageHeader({ eyebrow, title, description, actions }) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-4 border-b border-border pb-6">
      <div className="min-w-0 max-w-3xl">
        {eyebrow && <p className="font-mono text-sm uppercase tracking-widest text-accent">{eyebrow}</p>}
        <h1 className="mt-1 text-3xl font-semibold uppercase tracking-wide text-foreground sm:text-4xl">{title}</h1>
        {description && <p className="mt-2 text-base leading-relaxed text-muted">{description}</p>}
      </div>
      {actions}
    </header>
  )
}
