import { useState } from 'react'
import { Circle, MapContainer, Marker, Polyline, ScaleControl, TileLayer } from 'react-leaflet'
import MapBearingLines from '../../components/map/MapBearingLines.jsx'
import MapCameraController from '../../components/map/MapCameraController.jsx'
import MapContactsLayer from '../../components/map/MapContactsLayer.jsx'
import MapControls from '../../components/map/MapControls.jsx'
import MapHazards from '../../components/map/MapHazards.jsx'
import MapInspector from '../../components/map/MapInspector.jsx'
import MapLegend from '../../components/map/MapLegend.jsx'
import MapRangeRings from '../../components/map/MapRangeRings.jsx'
import MapRobotTrails from '../../components/map/MapRobotTrails.jsx'
import MapStatusOverlay from '../../components/map/MapStatusOverlay.jsx'
import MapStormCell from '../../components/map/MapStormCell.jsx'
import { BASE_LAYERS } from '../../components/map/mapLayers.js'
import { markerIcon } from '../../components/map/markerIcons.js'
import { FEED_MODE, useMission } from '../../context/MissionContext.jsx'
import { CAMP, MAP_BOUNDS } from '../../data/location.js'
import { parseCoords } from '../../utils/geo.js'
import { buildMapFeatures, buildMapZones, buildMockStorm } from '../../utils/mapFeatures.js'

// Fallback viewport for the local simulation, used until GET /map reports the
// real bounds.
const VIEW_BOUNDS = [
  [MAP_BOUNDS.south, MAP_BOUNDS.west],
  [MAP_BOUNDS.north, MAP_BOUNDS.east],
]

const MOCK_CAMP = { ...CAMP, lat: parseCoords(CAMP.coords)[0], lon: parseCoords(CAMP.coords)[1] }

// GET /map returns north/south/east/west; Leaflet wants two corners.
function viewBoundsFrom(map) {
  if (!map?.bounds) return VIEW_BOUNDS
  const { north, south, east, west } = map.bounds
  if ([north, south, east, west].some((value) => typeof value !== 'number')) return VIEW_BOUNDS
  return [
    [south, west],
    [north, east],
  ]
}

const DEFAULT_OVERLAYS = {
  route: true,
  waypoints: true,
  equipment: true,
  hazards: true,
  trails: true,
  contacts: false,
  rings: true,
  bearing: true,
}

const DEFAULT_SELECTION = 'explorer'

function isOverlayShown(feature, overlays) {
  if (feature.group === 'equipment') return overlays.equipment
  if (feature.group === 'kit') return overlays.equipment
  if (feature.group === 'waypoint') return overlays.waypoints
  if (feature.group === 'contact') return overlays.hazards
  return true
}

// A completed leg is drawn solid, the one being walked is highlighted, the rest
// stay dashed. This is the shape of the day's plan, not a single generic line.
const LEG_CLASS = {
  completed: 'namib-route-completed',
  active: 'namib-route-active',
  planned: 'namib-route',
}

export default function ExpeditionMap({ track }) {
  const { state, feedMode } = useMission()
  const [baseLayerId, setBaseLayerId] = useState(BASE_LAYERS[0].id)
  const [overlays, setOverlays] = useState(DEFAULT_OVERLAYS)
  const [selectedId, setSelectedId] = useState(DEFAULT_SELECTION)
  const [recenterToken, setRecenterToken] = useState(0)

  const features = buildMapFeatures(state, track)
  const hazards = buildMapZones(state)
  const viewBounds = viewBoundsFrom(state.map)
  const baseLayer = BASE_LAYERS.find((layer) => layer.id === baseLayerId) ?? BASE_LAYERS[0]
  const selectedFeature = features.find((feature) => feature.id === selectedId) ?? null
  const visibleFeatures = features.filter((feature) => isOverlayShown(feature, overlays))

  const legs = state.explorerRoute?.legs ?? []
  // Fall back to the completed/planned split when the route has no leg metadata
  // (the flat /location/route payload, or mock mode).
  const useLegs = legs.length > 1
  // Live mode gets the camp reference from /map; mock mode falls back to the
  // rehearsal constant so the rings and bearing line still anchor somewhere.
  const camp = state.mapCamp ?? (feedMode === FEED_MODE.LIVE ? null : MOCK_CAMP)
  const storm = state.mapStorm ?? (feedMode === FEED_MODE.LIVE ? null : buildMockStorm(state))

  const toggleOverlay = (key) => setOverlays((current) => ({ ...current, [key]: !current[key] }))
  const recenterOnExplorer = () => setRecenterToken((token) => token + 1)

  return (
    <figure className="flex flex-col gap-4">
      <MapControls
        track={track}
        baseLayerId={baseLayer.id}
        onBaseLayerChange={setBaseLayerId}
        overlays={overlays}
        onToggleOverlay={toggleOverlay}
        onRecenter={recenterOnExplorer}
      />

      <div
        role="region"
        aria-label={
          state.map
            ? 'Interactive map of the expedition area around Camp Alpha. Positions come from the simulation engine and are not for navigation.'
            : 'Interactive illustrative map of the expedition area around Camp Alpha. Positions are simulated and not for navigation.'
        }
        data-base-layer={baseLayer.id}
        className="namib-map-frame relative h-120 w-full overflow-hidden rounded-xl border border-border lg:h-155"
      >
        <MapContainer
          bounds={viewBounds}
          boundsOptions={{ padding: [24, 24] }}
          scrollWheelZoom
          className="namib-map size-full"
        >
          <TileLayer
            key={baseLayer.id}
            url={baseLayer.url}
            attribution={baseLayer.attribution}
            maxZoom={baseLayer.maxZoom}
          />
          <ScaleControl position="bottomright" imperial={false} />

          <MapCameraController
            position={track.position}
            following={track.isPlaying}
            recenterToken={recenterToken}
          />

          {overlays.rings && <MapRangeRings camp={camp} rings={state.mapRings} />}
          {overlays.trails && (
            <MapRobotTrails trails={state.mapRobotTrails} camp={camp} showPatrolRing={overlays.rings === false} />
          )}
          {overlays.contacts && (
            <MapContactsLayer camp={camp} contacts={state.mapRadioContacts} />
          )}
          {overlays.bearing && <MapBearingLines explorer={track.position} camp={camp} />}
          {overlays.hazards && <MapStormCell storm={storm} />}
          {overlays.hazards && <MapHazards hazards={hazards} />}

          {overlays.route && useLegs
            ? legs.map((leg) => (
                <Polyline
                  key={`leg-${leg.index}`}
                  positions={leg.path}
                  pathOptions={{
                    className: LEG_CLASS[leg.status] ?? LEG_CLASS.planned,
                    weight: leg.status === 'active' ? 4 : 3,
                    interactive: false,
                  }}
                />
              ))
            : overlays.route && (
                <>
                  {track.completedPath.length > 1 && (
                    <Polyline
                      positions={track.completedPath}
                      pathOptions={{ className: 'namib-route-completed', weight: 3, interactive: false }}
                    />
                  )}
                  {track.plannedPath.length > 1 && (
                    <Polyline
                      positions={track.plannedPath}
                      pathOptions={{ className: 'namib-route', weight: 3, interactive: false }}
                    />
                  )}
                </>
              )}

          <Circle
            center={track.position}
            radius={state.explorerPosition?.accuracyM ?? 40}
            pathOptions={{ className: 'namib-accuracy', weight: 1, fillOpacity: 0.12, interactive: false }}
          />

          {visibleFeatures.map((feature) => (
            <Marker
              key={feature.id}
              position={feature.coords}
              icon={markerIcon(feature.kind, {
                tone: feature.tone,
                selected: feature.id === selectedId,
                moving: feature.moving,
                tracked: feature.group === 'explorer',
              })}
              title={feature.name}
              zIndexOffset={feature.group === 'explorer' || feature.group === 'contact' ? 1000 : 0}
              eventHandlers={{ click: () => setSelectedId(feature.id) }}
            />
          ))}
        </MapContainer>

        <div className="namib-north-arrow pointer-events-none absolute top-3 right-3 z-[1000]" aria-hidden="true">
          N
        </div>

        <MapStatusOverlay
          track={track}
          detection={state.detection}
          live={state.map !== null}
          contactCount={state.mapContacts?.length ?? 0}
          storm={storm}
        />
      </div>

      <MapInspector feature={selectedFeature} />
      <MapLegend rings={state.mapRings} />
    </figure>
  )
}
