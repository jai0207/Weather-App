import { useMemo, useState } from 'react'                          // React hooks
import { useTrips } from '../../state/trips'                       // trips store
import { countryName } from '../../utils/country'                  // "JP" -> "Japan"
import { searchCities, type SearchHit } from '../../utils/citySearch' // city search
import { dayNumber, todayString } from '../../utils/tripInfo'      // date helpers
import BestDestination from './BestDestination'                    // NEW: ranks places by weather
import TripCard from './TripCard'                                  // one trip
import './trips.css'                                               // styles for this screen

// "Tokyo, Tokyo, Japan" style text for a search result.
const hitLabel = (h: SearchHit): string => [h.name, h.state, countryName(h.country)].filter(Boolean).join(', ')

function TripsScreen(): React.JSX.Element {
  const trips = useTrips((s) => s.trips)                           // all trips
  const addTrip = useTrips((s) => s.addTrip)                       // save a new one

  const [query, setQuery] = useState('')                           // what the user typed
  const [picked, setPicked] = useState<SearchHit | null>(null)     // the chosen destination
  const [start, setStart] = useState('')                           // first day
  const [end, setEnd] = useState('')                               // last day
  const [error, setError] = useState('')                           // message under the form

  // Search results; only while no city is chosen yet.
  const hits = useMemo(() => (picked ? [] : searchCities(query, 6)), [query, picked])

  // Choose a result.
  const pick = (hit: SearchHit): void => {
    setPicked(hit)                                                 // remember it
    setQuery(hitLabel(hit))                                        // show its name in the box
    setError('')
  }

  // Check the form and save the trip.
  const submit = (): void => {
    if (!picked) return setError('Choose a city from the list.')
    if (!start || !end) return setError('Pick a start and an end date.')
    if (dayNumber(end) < dayNumber(start)) return setError('The end date cannot be before the start date.')
    if (dayNumber(end) < dayNumber(todayString())) return setError('That trip is already over.')
    if (dayNumber(end) - dayNumber(start) > 60) return setError('A trip can be at most 61 days long.')
    addTrip({ name: picked.name, country: picked.country, lat: picked.lat, lon: picked.lon, start, end })
    setQuery('')                                                   // clear the form
    setPicked(null)
    setStart('')
    setEnd('')
    setError('')
  }

  // Trips in date order: the next one first.
  const sorted = [...trips].sort((a, b) => dayNumber(a.start) - dayNumber(b.start))

  return (
    <div className="trips">
      <div className="trips-inner">
        <h1 className="trips-title">Trips</h1>

        {/* The form for a new trip. */}
        <section className="trips-form">
          <div className="trips-search">
            <input
              className="trips-input"
              placeholder="Where are you going? Search a city…"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value)                           // update the text
                setPicked(null)                                    // typing again clears the choice
              }}
            />
            {hits.length > 0 && (
              <div className="trips-results">
                {hits.map((h) => (
                  <button key={`${h.name}-${h.lat}-${h.lon}`} className="trips-result" onClick={() => pick(h)}>
                    {hitLabel(h)}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="trips-dates">
            <label className="trips-field">
              From
              <input type="date" className="trips-input" value={start} min={todayString()} onChange={(e) => setStart(e.target.value)} />
            </label>
            <label className="trips-field">
              To
              <input type="date" className="trips-input" value={end} min={start || todayString()} onChange={(e) => setEnd(e.target.value)} />
            </label>
            <button className="trips-add" onClick={submit}>
              Add trip
            </button>
          </div>
          {error && <p className="trips-error">{error}</p>}
        </section>

        {/* NEW: which of your places has the best weather. */}
        <BestDestination />

        {/* The trips. */}
        {sorted.length === 0 ? (
          <p className="trips-empty">No trips yet. Search a city and pick your dates to plan one.</p>
        ) : (
          sorted.map((trip) => <TripCard key={trip.id} trip={trip} />)
        )}
      </div>
    </div>
  )
}

export default TripsScreen // lets App.tsx import it