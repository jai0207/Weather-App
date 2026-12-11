import citiesRaw from '../assets/cities.json'

export type CityRecord = [string, string, number, number, number, string?]

export interface WorldCity {
  name: string
  country: string
  lat: number
  lng: number
  population: number
}

// Parsed once at startup from the ~34,000-city catalog.
export const worldCities: WorldCity[] = (citiesRaw as unknown as CityRecord[]).map(
  ([name, country, lat, lng, population]) => ({ name, country, lat, lng, population })
)

// Picks cities so no two labels lie closer than "minDegrees" (prevents pile-ups).
function pickSpread(cities: WorldCity[], minDegrees: number): WorldCity[] {
  const chosen: WorldCity[] = []
  for (const c of cities) {
    const tooClose = chosen.some((k) => {
      const dLat = k.lat - c.lat
      let dLng = Math.abs(k.lng - c.lng)
      if (dLng > 180) dLng = 360 - dLng
      return dLat * dLat + dLng * dLng < minDegrees * minDegrees
    })
    if (!tooClose) chosen.push(c)
  }
  return chosen
}

// 1M+ spread cities for globe labels and fair Daily Landfall mystery targets.
export const bigCities = pickSpread(
  worldCities.filter((c) => c.population >= 1_000_000),
  1.2
)

// Zoomed-out globe dots and Dawn Chaser candidates (500k+).
export const mediumCities = worldCities.filter((c) => c.population >= 500_000)

// Zoomed-in globe dots (100k+).
export const denseCities = worldCities.filter((c) => c.population >= 100_000)

// Auto-tour stops (5M+).
export const tourCities = worldCities.filter((c) => c.population >= 5_000_000)

// Great-circle distance in km between two points on Earth.
export function distanceKm(aLat: number, aLon: number, bLat: number, bLon: number): number {
  const rad = Math.PI / 180
  const h =
    Math.sin(((bLat - aLat) * rad) / 2) ** 2 +
    Math.cos(aLat * rad) * Math.cos(bLat * rad) * Math.sin(((bLon - aLon) * rad) / 2) ** 2
  return 12742 * Math.asin(Math.min(1, Math.sqrt(h)))
}

// Finds the closest city in the catalog to any clicked coordinate.
export function nearestCity(lat: number, lng: number, pool: WorldCity[] = worldCities): WorldCity {
  let best = pool[0]
  let bestDist = Infinity
  const cosLat = Math.cos((lat * Math.PI) / 180)
  for (const city of pool) {
    const dLat = city.lat - lat
    let dLng = Math.abs(city.lng - lng)
    if (dLng > 180) dLng = 360 - dLng
    const dist = dLat * dLat + (dLng * cosLat) ** 2
    if (dist < bestDist) {
      bestDist = dist
      best = city
    }
  }
  return best
}

const COMPASS_ARROWS = ['↑ N', '↗ NE', '→ E', '↘ SE', '↓ S', '↙ SW', '← W', '↖ NW']

// Exact clockwise compass bearing (0..360°, where 0 = North, 90 = East).
export function compassBearingDeg(fromLat: number, fromLon: number, toLat: number, toLon: number): number {
  const rad = Math.PI / 180
  const phi1 = fromLat * rad
  const phi2 = toLat * rad
  const dLambda = (toLon - fromLon) * rad
  const y = Math.sin(dLambda) * Math.cos(phi2)
  const x = Math.cos(phi1) * Math.sin(phi2) - Math.sin(phi1) * Math.cos(phi2) * Math.cos(dLambda)
  return ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360
}

// Compass direction from point A toward point B.
export function compassDirection(fromLat: number, fromLon: number, toLat: number, toLon: number): string {
  const deg = compassBearingDeg(fromLat, fromLon, toLat, toLon)
  const idx = Math.round(deg / 45) % 8
  return COMPASS_ARROWS[idx]
}
