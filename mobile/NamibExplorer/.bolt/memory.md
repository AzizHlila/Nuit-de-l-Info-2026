# Project memory

## Product intent & audience

- Native Android app "Namib Explorer Co-Pilot": tactical mission-control companion for a solo explorer in extreme environments, inspired by Stéphane Lévin's 121-day solo Namib Desert expedition.
- Four sections via BottomNavigationView: STAR COMMAND (dashboard), PROTOCOLS (checklists), SIMULATION (telemetry lab), EXPEDITION (info hub + interactive map).
- All data is simulated/illustrative; UI must clearly mark GPS/telemetry as simulated, never real.

## Brand personality & voice

- Aerospace mission-control / military C2 aesthetic: professional, precise, calm-under-pressure. No playful consumer styling, no glassmorphism/neon/gradients.
- Compact technical labels; monospaced type for coordinates, timestamps, IDs, telemetry.

## Visual design & UX direction

- Palette: bg #0B1119, surfaces #151F2B, accent amber #F59E0B, telemetry #38BDF8, ok #22C55E, critical #EF4444, secondary text #94A3B8, primary text #FFFFFF.
- Rectangular cards, subtle borders, slightly rounded corners; amber marks active nav/primary actions; color-coded status indicators; subtle live-status animations.
- Sans-serif for content; mono for technical values.
- Phone-first: large touch targets, high contrast, expandable telemetry panels, fast access to critical alerts, portrait-friendly, offline-friendly, minimal cognitive load.

## Decisions, constraints & rationale

- Stack (strict): Kotlin + XML layouts, ViewBinding, ViewModel + LiveData/StateFlow, Repository pattern, Material Components, Jetpack, osmdroid (map), MPAndroidChart (charts, if compatible).
- Forbidden: Compose, JS/TS, React Native/Expo, WebView/HTML UI, Next.js.
- Single Activity + Fragments with BottomNavigationView; package `com.namib.explorer` split into data/ (models, repositories), viewmodels, ui/ (dashboard, protocols, simulation, expedition, map), adapters, utils.
- One shared mission-state ViewModel/repository drives all screens — simulation events (storm, extreme heat +70°C ground/47°C air, snake detection→CH2019 alert, low battery, explorer inactivity, normal) propagate to dashboard, map overlays, alerts, charts, equipment status. No independent simulation systems.
- Protocols: checkbox items with notes, priority, and overall GO/NO-GO readiness; covers solar, wind, habitat, robot, water/food, comms, batteries, out-of-camp prep, scientific/medical.
- Map: osmdroid with simulated GPS marker movement, route (completed/planned), habitat/water/solar/QrX16/CH2019 markers, hazard overlays, clickable info windows, toggles for route/equipment/waypoints/layers, center-on-explorer.
- Environment limitation: Gradle/Android toolchain unavailable here; project verified via source-level XML/resource consistency checks only. Full emulator build not yet run — treat as unverified until user builds locally.

## Open questions & assumptions

- Google Maps SDK vs osmdroid: osmdroid chosen (no API key needed); confirm acceptable.
- MPAndroidChart compatibility unconfirmed; may need fallback custom chart rendering.
- Exact simulated Namib coordinates and route waypoints not yet validated against any source.
- Build success on a real Android Studio/Gradle setup still unverified.