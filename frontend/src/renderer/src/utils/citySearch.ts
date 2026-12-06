import citiesRaw from '../assets/cities.json' // the ~34,000 world cities

type CityRecord = [string, string, number, number, number] // [name, country, lat, lng, population]

// One city the search can find.
export interface SearchHit {
  name: string
  country: string
  lat: number
  lon: number        // the store calls longitude "lon"
  population: number
}

// Built once when the file loads. The list is already sorted with the biggest cities first.
const index: SearchHit[] = (citiesRaw as unknown as CityRecord[]).map(
  ([name, country, lat, lon, population]) => ({ name, country, lat, lon, population })
)

// Same id recipe as the Save button on the globe, so a city saved from search and from the globe match.
export function makeCityId(h: { name: string; country?: string; lat: number; lon: number }): string {
  return `${h.name}-${h.country ?? ''}-${h.lat}-${h.lon}`.toLowerCase().replace(/\s+/g, '-')
}

// Finds cities by name: names that START with the text come first, names that only CONTAIN it come after.
export function searchCities(query: string, limit = 8): SearchHit[] {
  const q = query.trim().toLowerCase()      // ignore capital letters and spaces at the ends
  if (q.length < 2) return []               // wait until at least 2 letters are typed
  const starts: SearchHit[] = []            // names that begin with the text
  const contains: SearchHit[] = []          // names that have the text somewhere inside
  for (const c of index) {
    const name = c.name.toLowerCase()
    if (name.startsWith(q)) {
      starts.push(c)
      if (starts.length >= limit) break     // enough best matches: stop early
    } else if (contains.length < limit && name.includes(q)) {
      contains.push(c)
    }
  }
  return [...starts, ...contains].slice(0, limit) // best matches first, at most "limit" results
}