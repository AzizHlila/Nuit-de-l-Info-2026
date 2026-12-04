import { divIcon } from 'leaflet'

const GLYPHS = { helisurface: 'H', qrx16: 'R', ch2019: 'C' }
const iconCache = new Map()

export const MARKER_CLASS = (kind) => `namib-marker namib-marker--${kind}`

// Leaflet icons are cached so markers keep their identity across renders instead of re-creating DOM.
export function markerIcon(kind, { tone = 'ok', selected = false, moving = false, tracked = false } = {}) {
  const key = [kind, tone, selected, moving, tracked].join('|')
  if (!iconCache.has(key)) {
    const classes = [MARKER_CLASS(kind), `is-${tone}`, selected && 'is-selected', moving && 'is-moving']
      .filter(Boolean)
      .join(' ')
    iconCache.set(
      key,
      divIcon({
        className: tracked ? 'namib-marker-wrap namib-marker-wrap--tracked' : 'namib-marker-wrap',
        html: `<span class="${classes}">${GLYPHS[kind] ?? ''}</span>`,
        iconSize: [28, 28],
        iconAnchor: [14, 14],
        popupAnchor: [0, -14],
      }),
    )
  }
  return iconCache.get(key)
}
