import { useEffect, useRef } from 'react'
import { useMap } from 'react-leaflet'

const FOLLOW_PADDING = [80, 80]

// Pans only when the explorer leaves the visible area, so the map does not jump on every update.
export default function MapCameraController({ position, following, recenterToken }) {
  const map = useMap()
  const positionRef = useRef(position)

  useEffect(() => {
    positionRef.current = position
    if (following) map.panInside(position, { padding: FOLLOW_PADDING })
  }, [map, position, following])

  useEffect(() => {
    if (recenterToken > 0) map.panTo(positionRef.current)
  }, [map, recenterToken])

  return null
}
