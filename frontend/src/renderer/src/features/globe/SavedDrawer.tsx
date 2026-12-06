import { useMemo, useState } from 'react'                 // React hooks
import { useLocations } from '../../state/locations'      // saved cities + actions
import citiesRaw from '../../assets/cities.json'          // the ~34,000 world cities
import './drawer.css'                                     // styles for the drawer

type CityRecord = [string, string, number, number, number] // [name, country, lat, lng, population]

// One city that the search can find.
interface SearchHit {
  name: string
  country: string
  lat: number
  lon: number        // the store calls longitude "lon"
  population: number
}

// Built once when the file loads. The list is already sorted with the biggest cities first.
const searchIndex: SearchHit[] = (citiesRaw as unknown as CityRecord[]).map(
  ([name, country, lat, lon, population]) => ({ name, country, lat, lon, population })
)

// Same id recipe as the Save button on the globe, so a city saved from search and from the globe match.
function makeId(h: SearchHit): string {
  return `${h.name}-${h.country}-${h.lat}-${h.lon}`.toLowerCase().replace(/\s+/g, '-')
}

function SavedDrawer(): React.JSX.Element {
  // Everything the drawer needs from the store.
  const { savedCities, activeCityId, setActiveCity, removeCity, addCity, setPreviewCity } = useLocations()

  const [open, setOpen] = useState(false)   // is the drawer slid out?
  const [query, setQuery] = useState('')    // what the user typed in the search box

  // Search results: cities whose name starts with the query. Max 8, biggest first.
  // useMemo means it only recalculates when the query changes, not on every redraw.
  const hits = useMemo(() => {
    const q = query.trim().toLowerCase()    // ignore capital letters and spaces at the ends
    if (q.length < 2) return []             // wait until at least 2 letters are typed
    const found: SearchHit[] = []
    for (const c of searchIndex) {
      if (c.name.toLowerCase().startsWith(q)) {
        found.push(c)
        if (found.length === 8) break       // stop early; 8 results are enough
      }
    }
    return found
  }, [query])

  // Look at a search result: load its weather without saving it.
  const preview = (h: SearchHit): void => {
    setPreviewCity({ name: h.name, country: h.country, lat: h.lat, lon: h.lon })
  }

  // Save a search result and make it the active city.
  const save = (h: SearchHit): void => {
    const id = makeId(h)
    addCity({ id, name: h.name, country: h.country, lat: h.lat, lon: h.lon })
    setActiveCity(id)                       // this also clears the preview
    setQuery('')                            // empty the search box
  }

  // Is this search result already in the saved list?
  const isSaved = (h: SearchHit): boolean => savedCities.some((c) => c.id === makeId(h))

  return (
    <>
      {/* The button that opens the drawer; it sits at the bottom left of the screen. */}
      <button className="drawer-toggle" onClick={() => setOpen(true)}>
        Cities ({savedCities.length})
      </button>

      {/* The drawer itself. The "open" class slides it into view. */}
      <aside className={open ? 'drawer open' : 'drawer'}>
        <div className="drawer-header">
          <span className="drawer-title">My cities</span>
          <button className="drawer-close" onClick={() => setOpen(false)} aria-label="Close">
            ×
          </button>
        </div>

        {/* Search box. */}
        <input
          className="drawer-search"
          placeholder="Search a city…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />

        {/* Search results, only when something was found. */}
        {hits.length > 0 && (
          <div className="drawer-results">
            {hits.map((h) => (
              <div key={makeId(h)} className="result-row">
                <button className="result-main" onClick={() => preview(h)}>
                  <span>{h.name}, {h.country}</span>
                  <span className="muted">{h.population.toLocaleString('en-US')}</span>
                </button>
                {/* Already saved cities show a tick instead of the add button. */}
                {isSaved(h) ? (
                  <span className="muted">saved</span>
                ) : (
                  <button className="result-add" onClick={() => save(h)}>
                    + Save
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
        {query.trim().length >= 2 && hits.length === 0 && <p className="muted">No city found</p>}

        {/* The saved cities. */}
        <div className="drawer-section">Saved</div>
        <div className="drawer-list">
          {savedCities.map((c) => (
            <div key={c.id} className={c.id === activeCityId ? 'city-row active' : 'city-row'}>
              <button className="city-main" onClick={() => setActiveCity(c.id)}>
                {c.name}
                {c.country ? `, ${c.country}` : ''}
              </button>
              {/* The last city can't be removed, so the app always has something to show. */}
              <button
                className="city-remove"
                onClick={() => removeCity(c.id)}
                disabled={savedCities.length <= 1}
                aria-label={`Remove ${c.name}`}
              >
                ×
              </button>
            </div>
          ))}
        </div>
      </aside>
    </>
  )
}

export default SavedDrawer // lets GlobeScreen import it