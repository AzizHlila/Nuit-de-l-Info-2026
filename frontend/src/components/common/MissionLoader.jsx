export default function MissionLoader() {
  return (
    <div role="status" className="flex min-h-[60dvh] flex-col items-center justify-center gap-4 text-center">
      <span aria-hidden="true" className="size-10 animate-spin rounded-full border-2 border-accent border-t-transparent" />
      <p className="font-mono text-base uppercase tracking-widest text-muted">Establishing secure link to Star Command</p>
    </div>
  )
}
