import citiesRaw from '../assets/cities.json' // the ~34,000 world cities

type CityRecord = [string, string, number, number, number, string?] // [name, country, lat, lng, population, state]

// One city the search can find.
export interface SearchHit {
  name: string
  country: string
  state: string      // "Madhya Pradesh"; empty when unknown
  lat: number
  lon: number        // the store calls longitude "lon"
  population: number
}

// Built once when the file loads. The list is already sorted with the biggest cities first.
// We also keep lowercase copies of the names, so searching does not lowercase 34,000 names on every key press.
interface IndexEntry {
  hit: SearchHit
  nameLower: string
  stateLower: string
}

const index: IndexEntry[] = (citiesRaw as unknown as CityRecord[]).map(
  ([name, country, lat, lon, population, state]) => ({
    hit: { name, country, state: state ?? '', lat, lon, population },
    nameLower: name.toLowerCase(),
    stateLower: (state ?? '').toLowerCase()
  })
)

// Same id recipe as the Save button on the globe, so a city saved from search and from the globe match.
export function makeCityId(h: { name: string; country?: string; lat: number; lon: number }): string {
  return `${h.name}-${h.country ?? ''}-${h.lat}-${h.lon}`.toLowerCase().replace(/\s+/g, '-')
}

// Finds cities by city name or by state name. Order of the results:
//   1) cities whose name STARTS with the text
//   2) the biggest cities of a state whose name starts with the text
//   3) cities whose name only CONTAINS the text
export function searchCities(query: string, limit = 8): SearchHit[] {
  const q = query.trim().toLowerCase()      // ignore capital letters and spaces at the ends
  if (q.length < 2) return []               // wait until at least 2 letters are typed

  const starts: SearchHit[] = []            // names that begin with the text
  const byState: SearchHit[] = []           // cities of a state that matches the text
  const contains: SearchHit[] = []          // names that have the text somewhere inside

  for (const e of index) {                  // the index is sorted biggest first, so each list is too
    if (e.nameLower.startsWith(q)) {
      if (starts.length < limit) starts.push(e.hit)
    } else if (e.stateLower && e.stateLower.startsWith(q)) {
      if (byState.length < limit) byState.push(e.hit)
    } else if (e.nameLower.includes(q)) {
      if (contains.length < limit) contains.push(e.hit)
    }
    // Stop early once the best list is full and the others have enough too.
    if (starts.length >= limit) break
  }

  return [...starts, ...byState, ...contains].slice(0, limit) // best matches first, at most "limit" results
}