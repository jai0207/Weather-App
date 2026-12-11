/**
 * Returns the longitude (-180..180] where local solar time is 6:00 AM right now,
 * moving 15° westward every hour along Earth's sunrise terminator.
 */
export function sunriseLongitude(date: Date = new Date()): number {
  const utcHours = date.getUTCHours() + date.getUTCMinutes() / 60 + date.getUTCSeconds() / 3600
  const raw = ((((6 - utcHours) * 15 + 540) % 360) + 360) % 360 - 180
  return raw === -180 ? 180 : raw
}

/** Signed shortest longitude gap between two meridians (-180..180). */
export function lngDiff(a: number, b: number): number {
  return ((((a - b + 540) % 360) + 360) % 360) - 180
}

/**
 * Picks a populated city closest to the live 6 AM sunrise longitude,
 * slightly preferring mid-latitudes and skipping recently visited stops.
 */
export function pickDawnCity<T extends { name: string; lat: number; lng: number }>(
  cities: T[],
  date: Date = new Date(),
  excludeNames: string[] = []
): T | null {
  if (cities.length === 0) return null
  const targetLng = sunriseLongitude(date)
  const excluded = new Set(excludeNames)
  const pool = cities.filter((c) => !excluded.has(c.name))
  const candidates = pool.length > 0 ? pool : cities

  let best = candidates[0]
  let bestScore = Infinity
  for (const city of candidates) {
    const dLng = Math.abs(lngDiff(city.lng, targetLng))
    const score = dLng + Math.abs(city.lat) * 0.08
    if (score < bestScore) {
      bestScore = score
      best = city
    }
  }
  return best
}
