import { useEffect, useState } from 'react'
import { Outlet } from 'react-router'
import Header from './Header.jsx'
import Sidebar from './Sidebar.jsx'
import BackendErrorBanner from '../common/BackendErrorBanner.jsx'
import OfflineBanner from '../common/OfflineBanner.jsx'
import MissionLoader from '../common/MissionLoader.jsx'

const BOOT_DELAY_MS = 700

export default function AppShell() {
  const [menuOpen, setMenuOpen] = useState(false)
  const [booted, setBooted] = useState(false)

  useEffect(() => {
    const timerId = setTimeout(() => setBooted(true), BOOT_DELAY_MS)
    return () => clearTimeout(timerId)
  }, [])

  const closeMenu = () => setMenuOpen(false)

  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[16rem_minmax(0,1fr)]">
      <a
        href="#main-content"
        className="sr-only z-50 rounded-md bg-accent px-4 py-2 font-medium text-background focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
      >
        Skip to content
      </a>
      <Sidebar open={menuOpen} onClose={closeMenu} />
      <div className="flex min-w-0 flex-col">
        <Header menuOpen={menuOpen} onToggleMenu={() => setMenuOpen((open) => !open)} />
        <OfflineBanner />
        <BackendErrorBanner />
        <main id="main-content" tabIndex={-1} className="flex-1 px-4 py-6 sm:px-6 lg:px-8">
          {booted ? <Outlet /> : <MissionLoader />}
        </main>
      </div>
    </div>
  )
}
