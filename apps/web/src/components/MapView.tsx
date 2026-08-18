import { MapContainer, TileLayer, Marker, Circle, useMap } from 'react-leaflet'
import { divIcon } from 'leaflet'
import { useEffect } from 'react'
import type { Listing } from '../types'
import { CATEGORY_META } from '../types'
import { USER_LOCATION } from '../lib/geo'
import 'leaflet/dist/leaflet.css'

function userIcon() {
  return divIcon({
    className: '',
    html: `<div style="width:16px;height:16px;border-radius:9999px;background:#35d68a;border:3px solid #0b1310;box-shadow:0 0 0 4px rgba(53,214,138,0.25)"></div>`,
    iconSize: [16, 16],
    iconAnchor: [8, 8],
  })
}

function pinIcon(emoji: string, active: boolean, sponsored: boolean) {
  const bg = active ? 'linear-gradient(180deg, #ffc857, #f5a623)' : '#16211c'
  const border = sponsored ? '#ffc857' : '#23342c'
  const scale = active ? 1.18 : 1
  const glow = active
    ? '0 2px 8px rgba(0,0,0,0.4), 0 0 0 4px rgba(245,166,35,0.18), 0 0 18px rgba(245,166,35,0.55)'
    : '0 2px 8px rgba(0,0,0,0.4)'
  return divIcon({
    className: '',
    html: `<div style="
      transform: scale(${scale});
      transition: transform 220ms cubic-bezier(0.16,1,0.3,1), box-shadow 220ms ease;
      width:34px;height:34px;border-radius:9999px;
      background:${bg};
      border:2px solid ${border};
      display:flex;align-items:center;justify-content:center;
      font-size:16px;
      box-shadow:${glow};
    ">${emoji}</div>`,
    iconSize: [34, 34],
    iconAnchor: [17, 17],
  })
}

function RecenterOnRadius({ radiusKm }: { radiusKm: number }) {
  const map = useMap()
  useEffect(() => {
    const metersPerPixelZoom = { 1: 15, 3: 14, 5: 13, 10: 12, 25: 11 } as Record<number, number>
    map.setView([USER_LOCATION.lat, USER_LOCATION.lng], metersPerPixelZoom[radiusKm] ?? 13, {
      animate: true,
    })
  }, [radiusKm, map])
  return null
}

export default function MapView({
  listings,
  radiusKm,
  selectedId,
  onSelect,
}: {
  listings: Listing[]
  radiusKm: number
  selectedId: string | null
  onSelect: (id: string) => void
}) {
  return (
    <MapContainer
      center={[USER_LOCATION.lat, USER_LOCATION.lng]}
      zoom={13}
      zoomControl={false}
      attributionControl={true}
      className="absolute inset-0"
    >
      <TileLayer
        url="https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png"
        attribution='&copy; OpenStreetMap &copy; CARTO'
      />
      <RecenterOnRadius radiusKm={radiusKm} />
      <Circle
        center={[USER_LOCATION.lat, USER_LOCATION.lng]}
        radius={radiusKm * 1000}
        pathOptions={{ color: '#f5a623', weight: 1, fillOpacity: 0.03, opacity: 0.35 }}
      />
      <Marker position={[USER_LOCATION.lat, USER_LOCATION.lng]} icon={userIcon()} />
      {listings.map((l) => (
        <Marker
          key={l.id}
          position={[l.lat, l.lng]}
          icon={pinIcon(l.images[0] ?? CATEGORY_META[l.category].emoji, l.id === selectedId, l.sponsored)}
          eventHandlers={{ click: () => onSelect(l.id) }}
        />
      ))}
    </MapContainer>
  )
}
