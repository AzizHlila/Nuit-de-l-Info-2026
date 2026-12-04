import { MAP_BOUNDS } from '../data/location.js'

const EARTH_RADIUS_M = 6371000

export function parseCoords(coords) {
  const [lat, lng] = coords.split(',').map((part) => Number.parseFloat(part))
  return [lat, lng]
}

export function percentToLatLng(x, y) {
  const { north, south, west, east } = MAP_BOUNDS
  return [north - (y / 100) * (north - south), west + (x / 100) * (east - west)]
}

export function formatLatLng([lat, lng]) {
  return `${lat.toFixed(4)}, ${lng.toFixed(4)}`
}

export function distanceMeters([lat1, lng1], [lat2, lng2]) {
  const toRadians = (degrees) => (degrees * Math.PI) / 180
  const deltaLat = toRadians(lat2 - lat1)
  const deltaLng = toRadians(lng2 - lng1)
  const a =
    Math.sin(deltaLat / 2) ** 2 +
    Math.cos(toRadians(lat1)) * Math.cos(toRadians(lat2)) * Math.sin(deltaLng / 2) ** 2
  return 2 * EARTH_RADIUS_M * Math.asin(Math.sqrt(a))
}

const lerpPoint = ([lat1, lng1], [lat2, lng2], t) => [lat1 + (lat2 - lat1) * t, lng1 + (lng2 - lng1) * t]

// Splits a polyline at a fraction (0 to 1) of its length, measured along the great-circle segments.
export function splitPath(points, fraction) {
  const lengths = points.slice(1).map((point, index) => distanceMeters(points[index], point))
  const totalM = lengths.reduce((sum, length) => sum + length, 0)
  const targetM = Math.min(1, Math.max(0, fraction)) * totalM

  let travelledM = 0
  for (let index = 0; index < lengths.length; index += 1) {
    const length = lengths[index]
    const isLastSegment = index === lengths.length - 1
    if (targetM <= travelledM + length || isLastSegment) {
      const t = length > 0 ? Math.min(1, Math.max(0, (targetM - travelledM) / length)) : 0
      const position = lerpPoint(points[index], points[index + 1], t)
      return {
        position,
        completed: [...points.slice(0, index + 1), position],
        planned: [position, ...points.slice(index + 1)],
        totalM,
      }
    }
    travelledM += length
  }
  return null
}
