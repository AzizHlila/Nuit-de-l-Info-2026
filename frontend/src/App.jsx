import { lazy, Suspense } from 'react'
import { BrowserRouter, Route, Routes } from 'react-router'
import { MissionProvider } from './context/MissionContext.jsx'
import AppShell from './components/layout/AppShell.jsx'
import MissionLoader from './components/common/MissionLoader.jsx'
import RouteNotFound from './components/common/RouteNotFound.jsx'

const StarCommand = lazy(() => import('./pages/StarCommand/StarCommand.jsx'))
const Protocols = lazy(() => import('./pages/Protocols/Protocols.jsx'))
const Simulation = lazy(() => import('./pages/Simulation/Simulation.jsx'))
const Expedition = lazy(() => import('./pages/Expedition/Expedition.jsx'))

function withPageLoader(Page) {
  return (
    <Suspense fallback={<MissionLoader />}>
      <Page />
    </Suspense>
  )
}

export default function App() {
  return (
    <MissionProvider>
      <BrowserRouter>
        <Routes>
          <Route element={<AppShell />}>
            <Route index element={withPageLoader(StarCommand)} />
            <Route path="protocols" element={withPageLoader(Protocols)} />
            <Route path="simulation" element={withPageLoader(Simulation)} />
            <Route path="expedition" element={withPageLoader(Expedition)} />
            <Route path="*" element={<RouteNotFound />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </MissionProvider>
  )
}
