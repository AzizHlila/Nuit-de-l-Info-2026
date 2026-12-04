export default function SectionHeader({ id, eyebrow, title, description, action }) {
  return (
    <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
      <div className="min-w-0">
        {eyebrow && <p className="font-mono text-sm uppercase tracking-widest text-accent">{eyebrow}</p>}
        <h2 id={id} className="text-xl font-semibold uppercase tracking-wide text-foreground sm:text-2xl">
          {title}
        </h2>
        {description && <p className="mt-1 max-w-prose text-base leading-relaxed text-muted">{description}</p>}
      </div>
      {action}
    </div>
  )
}
