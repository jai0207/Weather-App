import { useState } from 'react'                          // remembers the last dig
import { useLocations, type PreviewCity } from '../../state/locations' // shown place
import { distanceKm, nearestCity } from '../../utils/worldCities' // shared city lookup + distance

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
    const best = nearestCity(lat, lon)
    const km = distanceKm(lat, lon, best.lat, best.lng)
    const target = { name: best.name, country: best.country, lat: best.lat, lon: best.lng }
    // Always remember a real place to return to, even if it was a saved city
    const back = { name: place.name, country: place.country, lat: place.lat, lon: place.lon }
    setDig({ from: place.name, back, target, km })
    setPreviewCity(target)                                // the globe flies there
  }

  return (
    <div className="antipode-wrap">
      <button
        className={flipped ? 'globe-pill active' : 'globe-pill'}
        onClick={handleClick}
        title={flipped ? 'Fly back to starting city' : 'Dig to the opposite side of Earth'}
      >
        {flipped ? '↩ Back home' : '🕳️ Opposite'}
      </button>
      {flipped && (
        <div className="antipode-note">
          Opposite of {dig.from}: {Math.round(dig.km)} km away
        </div>
      )}
    </div>
  )
}

export default AntipodeButton