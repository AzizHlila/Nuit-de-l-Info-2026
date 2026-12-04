import { Link } from 'react-router'
import Panel from './Panel.jsx'

export default function RouteNotFound() {
  return (
    <Panel className="mx-auto mt-10 max-w-xl text-center">
      <h1 className="text-2xl font-semibold uppercase tracking-wide text-foreground">Signal lost</h1>
      <p className="mt-2 text-base text-muted">This page is not part of the mission console.</p>
      <Link
        to="/"
        className="mt-5 inline-flex rounded-md border border-accent px-4 py-2 font-medium text-accent hover:bg-accent hover:text-background"
      >
        Return to Star Command
      </Link>
    </Panel>
  )
}
