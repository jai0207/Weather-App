import { useMemo, useState } from 'react'                                // React hooks
import { useLocations } from '../../state/locations'                     // saved cities + actions
import { countryName } from '../../utils/country'                        // "IN" -> "India"
import { makeCityId, searchCities, type SearchHit } from '../../utils/citySearch' // the search helpers

function SearchBar(): React.JSX.Element {
  const { savedCities, setActiveCity, setPreviewCity } = useLocations() // what the search needs from the store
  const [query, setQuery] = useState('')                                // what the user typed

  // Results; only recalculated when the text changes.
  const hits = useMemo(() => searchCities(query), [query])

  // Runs when the user picks a result (click, or Enter for the first one).
  const choose = (hit: SearchHit): void => {
    const id = makeCityId(hit)
    if (savedCities.some((c) => c.id === id)) {
      setActiveCity(id)                                                 // already saved: just select it
    } else {
      setPreviewCity({ name: hit.name, country: hit.country, lat: hit.lat, lon: hit.lon }) // preview it; the Save chip appears
    }
    setQuery('')                                                        // empty the box
  }

  return (
    <div className="search">
      <input
        className="search-input"
        placeholder="Search a city or state…"
        value={query}
        onChange={(e) => setQuery(e.target.value)}                      // update the text on every key press
        onKeyDown={(e) => {
          if (e.key === 'Enter' && hits.length > 0) choose(hits[0])     // Enter picks the best match
          if (e.key === 'Escape') setQuery('')                          // Escape clears the box
        }}
      />
      {/* A small × to clear the box. */}
      {query && (
        <button className="search-clear" onClick={() => setQuery('')} aria-label="Clear search">
          ×
        </button>
      )}

      {/* The dropdown of results. */}
      {hits.length > 0 && (
        <div className="search-results">
          {hits.map((h) => (
            <button key={makeCityId(h)} className="search-row" onClick={() => choose(h)}>
              {/* "Indore, Madhya Pradesh, India": the state is left out when we do not know it. */}
              <span>{[h.name, h.state, countryName(h.country)].filter(Boolean).join(', ')}</span>
              <span className="search-pop">{h.population.toLocaleString('en-US')}</span>
            </button>
          ))}
        </div>
      )}
      {query.trim().length >= 2 && hits.length === 0 && (
        <div className="search-results search-empty">No city or state found</div>
      )}
    </div>
  )
}

export default SearchBar // lets GlobeScreen import it