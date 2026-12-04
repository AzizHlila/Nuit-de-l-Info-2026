import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { CAMP, EXPLORER_POSITION, WAYPOINTS } from '../data/location.js'
import { FEED_MODE, useMission } from '../context/MissionContext.jsx'
import { distanceMeters, parseCoords, splitPath } from '../utils/geo.js'

export const TRACK_STATUS = { MOVING: 'MOVING', STOPPED: 'STOPPED', INACTIVE: 'INACTIVE' }

// Simulated time to cover the planned route. These are simulated positions, not GPS fixes.
const TRACK_DURATION_MS = 120000
// React state updates about ten times a second; the marker transition fills the gaps smoothly.
const COMMIT_INTERVAL_MS = 100

// Below this speed the engine is telling us the explorer has stopped walking.
const MOVING_SPEED_MPS = 0.2

const CAMP_POSITION = parseCoords(CAMP.coords)
const TRACK_POINTS = [
  EXPLORER_POSITION.coords,
  WAYPOINTS.find((waypoint) => waypoint.id === 'wp-dune').coords,
  WAYPOINTS.find((waypoint) => waypoint.id === 'heli').coords,
].map(parseCoords)

// Empty rather than null: Leaflet draws an empty polyline as nothing, while a
// null path crashes it.
const NO_PATH = []

// Live track: the position comes from GET /map (the explorer pin), the planned
// route from the same payload, and the completed/remaining split from the route's
// own progress counters.
function liveTrack(state, { inactive }) {
  const fix = state.explorerPosition
  const route = state.explorerRoute
  const hasFix = typeof fix?.lat === 'number' && typeof fix?.lon === 'number'
  const position = hasFix ? [fix.lat, fix.lon] : CAMP_POSITION

  const path = route?.path ?? NO_PATH
  const fraction = route?.totalDistanceM ? Math.min(1, route.completedDistanceM / route.totalDistanceM) : 0
  const split = path.length > 1 ? splitPath(path, fraction) : null

  // The polyline and the GPS fix come from the same engine, but a fix can sit
  // slightly off the planned line, so the completed path ends on the real fix.
  const completedPath = split ? [...split.completed, position] : NO_PATH
  const plannedPath = split ? [position, ...split.planned] : NO_PATH

  const moving =
    typeof fix?.speedMps === 'number' ? fix.speedMps >= MOVING_SPEED_MPS : state.vitals.movement >= 20
  const status = inactive ? TRACK_STATUS.INACTIVE : moving ? TRACK_STATUS.MOVING : TRACK_STATUS.STOPPED

  return {
    status,
    fraction,
    position,
    completedPath,
    plannedPath,
    distanceFromCampM: fix?.distanceFromCampM ?? distanceMeters(CAMP_POSITION, position),
  }
}

export function useExplorerTrack({ inactive }) {
  const { state, feedMode } = useMission()
  const live = feedMode === FEED_MODE.LIVE

  const [fraction, setFraction] = useState(0)
  const [isPlaying, setIsPlaying] = useState(false)
  const fractionRef = useRef(0)
  const playing = isPlaying && !inactive && !live

  const commitFraction = useCallback((value) => {
    fractionRef.current = value
    setFraction(value)
  }, [])

  useEffect(() => {
    if (!playing) return undefined

    let frameId = 0
    let lastCommit = Number.NEGATIVE_INFINITY
    const startedAt = performance.now() - fractionRef.current * TRACK_DURATION_MS

    const step = (now) => {
      const next = Math.min(1, (now - startedAt) / TRACK_DURATION_MS)
      const finished = next >= 1
      if (finished || now - lastCommit >= COMMIT_INTERVAL_MS) {
        lastCommit = now
        commitFraction(next)
      }
      if (finished) {
        setIsPlaying(false)
        return
      }
      frameId = requestAnimationFrame(step)
    }

    frameId = requestAnimationFrame(step)
    return () => cancelAnimationFrame(frameId)
  }, [playing, commitFraction])

  // In live mode the button no longer drives an animation; it toggles whether the
  // camera follows the explorer marker as fresh fixes arrive.
  const togglePlaying = useCallback(() => {
    if (!live && fractionRef.current >= 1) commitFraction(0)
    setIsPlaying((current) => !current)
  }, [commitFraction, live])

  const reset = useCallback(() => {
    setIsPlaying(false)
    commitFraction(0)
  }, [commitFraction])

  const simulated = useMemo(() => {
    const path = splitPath(TRACK_POINTS, fraction)
    if (!path) return null
    return {
      status: inactive ? TRACK_STATUS.INACTIVE : playing ? TRACK_STATUS.MOVING : TRACK_STATUS.STOPPED,
      fraction,
      position: path.position,
      completedPath: [CAMP_POSITION, ...path.completed],
      plannedPath: path.planned,
      distanceFromCampM: distanceMeters(CAMP_POSITION, path.position),
    }
  }, [fraction, inactive, playing])

  const track = live ? liveTrack(state, { inactive }) : simulated ?? liveTrack(state, { inactive })

  return {
    ...track,
    // `isPlaying` keeps one meaning per mode: replaying the canned track in mock,
    // following the explorer in live. The camera and the button read this.
    isPlaying: live ? isPlaying : playing,
    togglePlaying,
    reset,
  }
}
