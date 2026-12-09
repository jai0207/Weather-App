import { useState } from 'react'                          // remembers the last dig
import citiesRaw from '../../assets/cities.json'          // world cities
import { useLocations, type PreviewCity } from '../../state/locations' // shown place

type Row = [string, string, number, number, number, string?] // name, country, lat, lng, ...

// Distance in km between two points on the globe
function distanceKm(aLat: number, aLon: number, bLat: number, bLon: number): number {
  const rad = Math.PI / 180                               // degrees to radians
  const h =
    Math.sin(((bLat - aLat) * rad) / 2) ** 2 +
    Math.cos(aLat * rad) * Math.cos(bLat * rad) * Math.sin(((bLon - aLon) * rad) / 2) ** 2
  return 12742 * Math.asin(Math.min(1, Math.sqrt(h)))     // 12742 = Earth's diameter
}

// What we remember after digging
interface Dig {
  from: string                                            // where we started
  back: PreviewCity                                       // city to fly back to
  target: PreviewCity                                     // city we landed in
  km: number                                              // distance from the exact spot
}

function AntipodeButton(): React.JSX.Element | null {
  const { savedCities, activeCityId, previewCity, setPreviewCity } = useLocations()
  const [dig, setDig] = useState<Dig | null>(null)        // last dig
  const place = previewCity ?? savedCities.find((c) => c.id === activeCityId) // shown place
  if (!place) return null                                 // no city, no button

  // Are we still looking at the city we dug to?
  const flipped = dig !== null && previewCity?.lat === dig.target.lat && previewCity?.lon === dig.target.lon

  const handleClick = (): void => {
    if (flipped) {
      setPreviewCity(dig.back)                            // the globe flies back
      setDig(null)
      return
    }
    const lat = -place.lat                                // flip north and south
    const lon = place.lon > 0 ? place.lon - 180 : place.lon + 180 // half way round
    let best = (citiesRaw as unknown as Row[])[0]         // closest so far
    let km = Infinity
    for (const row of citiesRaw as unknown as Row[]) {
      const d = distanceKm(lat, lon, row[2], row[3])
      if (d < km) {
        km = d
        best = row
      }
    }
    const target = { name: best[0], country: best[1], lat: best[2], lon: best[3] }
    // Always remember a real place to return to, even if it was a saved city
    const back = { name: place.name, country: place.country, lat: place.lat, lon: place.lon }
    setDig({ from: place.name, back, target, km })
    setPreviewCity(target)                                // the globe flies there
  }

  return (
    <div style={{ position: 'absolute', top: 80, left: '50%', transform: 'translateX(-50%)', zIndex: 15, pointerEvents: 'auto', textAlign: 'center' }}>
      <button
        onClick={handleClick}
        style={{ padding: '8px 16px', borderRadius: 999, cursor: 'pointer', color: '#fff', background: 'rgba(10, 20, 40, 0.88)', border: '1px solid rgba(255, 255, 255, 0.25)' }}
      >
        {flipped ? '↩ Back home' : '🕳️ Dig to the other side'}
      </button>
      {flipped && (
        <div style={{ marginTop: 6, padding: '4px 10px', borderRadius: 10, fontSize: 12, color: '#fff', background: 'rgba(10, 20, 40, 0.88)' }}>
          Nearest city to the opposite of {dig.from}: {Math.round(dig.km)} km away
        </div>
      )}
    </div>
  )
}

export default AntipodeButton