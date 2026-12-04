import { MARKER_CLASS } from './markerIcons.js'

const MARKER_ITEMS = [
  { kind: 'habitat', label: 'Habitat / camp' },
  { kind: 'water', label: 'Water station' },
  { kind: 'solar', label: 'Solar installation' },
  { kind: 'helisurface', label: 'Helisurface' },
  { kind: 'equipment', label: 'Equipment' },
  { kind: 'qrx16', label: 'QrX16 mule' },
  { kind: 'ch2019', label: 'CH2019 patrol' },
  { kind: 'waypoint', label: 'Waypoint' },
  { kind: 'explorer', label: 'Explorer' },
  { kind: 'contact', label: 'Security contact' },
]

const ZONE_ITEMS = [
  { kind: 'storm', label: 'Storm cell' },
  { kind: 'security', label: 'Security area' },
  { kind: 'restricted', label: 'Restricted' },
]

const LINE_ITEMS = [
  { className: 'namib-line-swatch--completed', label: 'Completed leg' },
  { className: 'namib-line-swatch--active', label: 'Active leg' },
  { className: 'namib-line-swatch--planned', label: 'Planned leg' },
  { className: 'namib-line-swatch--ring', label: 'Range ring' },
  { className: 'namib-line-swatch--trail-mule', label: 'Mule trail' },
  { className: 'namib-line-swatch--trail-patrol', label: 'Patrol trail' },
  { className: 'namib-line-swatch--bearing', label: 'Bearing to camp' },
  { className: 'namib-line-swatch--contact', label: 'Radio contact bearing' },
]

export default function MapLegend({ rings }) {
  return (
    <div className="flex flex-col gap-3 text-base text-muted">
      <ul aria-label="Map markers" className="flex flex-wrap gap-x-5 gap-y-2">
        {MARKER_ITEMS.map((item) => (
          <li key={item.kind} className="inline-flex items-center gap-2">
            <span aria-hidden="true" className={MARKER_CLASS(item.kind)} />
            {item.label}
          </li>
        ))}
      </ul>

      <ul aria-label="Map zones" className="flex flex-wrap gap-x-5 gap-y-2">
        {ZONE_ITEMS.map((item) => (
          <li key={item.kind} className="inline-flex items-center gap-2">
            <span aria-hidden="true" className={`namib-zone-swatch namib-zone-swatch--${item.kind}`} />
            {item.label}
          </li>
        ))}
      </ul>

      <ul aria-label="Map lines" className="flex flex-wrap gap-x-5 gap-y-2">
        {LINE_ITEMS.map((item) => (
          <li key={item.label} className="inline-flex items-center gap-2">
            <span aria-hidden="true" className={`namib-line-swatch ${item.className}`} />
            {item.label}
          </li>
        ))}
      </ul>

      {rings?.length > 0 && (
        <p className="text-sm text-muted">
          Range rings around camp:{' '}
          {rings
            .map((ring) => (ring.radius_m >= 1000 ? `${ring.radius_m / 1000} km` : `${ring.radius_m} m`))
            .join(' · ')}
        </p>
      )}
    </div>
  )
}
