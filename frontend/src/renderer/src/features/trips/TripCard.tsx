import { useEffect, useState } from 'react'                    // React hooks
import { fetchWeather } from '../../api/weatherApi'            // our API client
import type { WeatherResponse } from '../../api/types'         // contract type
import { useFlight } from '../../state/flight'                 // starts the plane flight
import { useLocations } from '../../state/locations'           // saved cities (the flight starts at the active one)
import { useSettings } from '../../state/settings'             // the chosen units
import { useTrips, type Trip } from '../../state/trips'        // trips store
import { useView } from '../../state/view'                     // switch screens
import ConditionIcon from '../../components/ConditionIcon'        // animated SVG weather icons
import { countryName } from '../../utils/country'              // "JP" -> "Japan"
import { forecastDaysFor, packList, statusText, todayString, tripStatus } from '../../utils/tripInfo' // trip maths
import { convertTemp, tempSymbol } from '../../utils/units'    // unit conversion
import { whole } from '../../utils/weatherView'               // rounds a number
import HereVsThere from './HereVsThere'                        // compare home and destination

// "2026-12-10" -> "Thu" (read in UTC so the day never shifts).
function shortDay(date: string): string {
  return new Date(`${date}T00:00:00Z`).toLocaleDateString('en-US', { weekday: 'short', timeZone: 'UTC' })
}

// "2026-12-10" -> "Dec 10".
function shortDate(date: string): string {
  return new Date(`${date}T00:00:00Z`).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' })
}

function TripCard({ trip }: { trip: Trip }): React.JSX.Element {
  const units = useSettings((s) => s.units)                    // °C or °F
  const removeTrip = useTrips((s) => s.removeTrip)             // delete this trip
  const togglePacked = useTrips((s) => s.togglePacked)         // tick an item
  const setNotes = useTrips((s) => s.setNotes)                 // NEW: save the note
  const addExtraItem = useTrips((s) => s.addExtraItem)         // NEW: add a custom item
  const removeExtraItem = useTrips((s) => s.removeExtraItem)   // NEW: delete a custom item
  const savedCities = useLocations((s) => s.savedCities)       // all saved cities
  const activeCityId = useLocations((s) => s.activeCityId)     // which one is active
  const setPreviewCity = useLocations((s) => s.setPreviewCity) // choose the place
  const startFlight = useFlight((s) => s.start)                // plays the flight on the globe
  const setView = useView((s) => s.setView)                    // switch screens

  const home = savedCities.find((c) => c.id === activeCityId)  // where the plane takes off
  const extraItems = trip.extraItems ?? []                     // custom items (safe for old data)
  const [draft, setDraft] = useState('')                       // NEW: text of the item being typed

  const status = tripStatus(trip.start, trip.end, todayString()) // countdown state
  // The backend forecasts 7 days, so we only ask when the trip is inside that window.
  const needsForecast = status.kind === 'active' || (status.kind === 'upcoming' && status.days <= 6)

  // Compare only when there is a home city, the trip is not over, and the two places differ.
  const samePlace = home !== undefined && Math.abs(home.lat - trip.lat) < 0.05 && Math.abs(home.lon - trip.lon) < 0.05
  const showComparison = home !== undefined && !samePlace && status.kind !== 'ended'

  const [weather, setWeather] = useState<WeatherResponse | null>(null) // the forecast, once it arrives
  const [failed, setFailed] = useState(false)                          // true when the request failed

  useEffect(() => {
    if (!needsForecast) return undefined                       // too far away (or over): no request
    let cancelled = false                                      // ignore outdated answers
    fetchWeather(trip.lat, trip.lon, 'metric', trip.name, trip.country)
      .then((data) => {
        if (!cancelled) setWeather(data)                       // keep the forecast
      })
      .catch(() => {
        if (!cancelled) setFailed(true)                        // show a short message
      })
    return () => {
      cancelled = true                                         // this request is now outdated
    }
  }, [needsForecast, trip.lat, trip.lon, trip.name, trip.country])

  const days = weather ? forecastDaysFor(weather.daily, trip.start, trip.end) : [] // forecast days inside the trip
  const items = packList(days)                                  // the generated pack list
  const from = weather?.units.temperature ?? 'C'                // unit the data came in
  const t = (value: number): number => whole(convertTemp(value, from, units))

  // The line under the forecast heading when there is nothing to show.
  let forecastNote = ''
  if (status.kind === 'ended') forecastNote = 'This trip is over.'
  else if (!needsForecast) forecastNote = 'The forecast appears 7 days before the trip.'
  else if (failed) forecastNote = "Couldn't load the forecast."
  else if (!weather) forecastNote = 'Loading the forecast…'
  else if (days.length === 0) forecastNote = 'No forecast for these dates yet.'

  const country = countryName(trip.country)                     // "Japan"

  // Adds the typed custom item and clears the box.
  const submitItem = (): void => {
    addExtraItem(trip.id, draft)
    setDraft('')
  }

  return (
    <article className={status.kind === 'ended' ? 'trip-card ended' : 'trip-card'}>
      {/* Header: place, dates and the countdown. */}
      <header className="trip-head">
        <div>
          <h2 className="trip-name">
            {trip.name}
            {country ? `, ${country}` : ''}
          </h2>
          <div className="trip-dates">
            {shortDate(trip.start)} – {shortDate(trip.end)}
          </div>
        </div>
        <div className="trip-head-right">
          <span className="trip-badge">{statusText(status)}</span>
          <button className="trip-x" onClick={() => removeTrip(trip.id)} aria-label={`Remove trip to ${trip.name}`}>
            ×
          </button>
        </div>
      </header>

      {/* The forecast for the trip days. */}
      <h3 className="trip-label">Forecast</h3>
      {days.length > 0 ? (
        <div className="trip-days">
          {days.map((d) => (
            <div key={d.date} className="trip-day">
              <span className="trip-day-name">{shortDay(d.date)}</span>
              <span className="trip-day-icon">
                <ConditionIcon code={d.condition.code} isDay={true} size={22} />
              </span>
              <span className="trip-day-temp">
                {t(d.tempMax)}° / {t(d.tempMin)}°
              </span>
            </div>
          ))}
        </div>
      ) : (
        <p className="trip-note">{forecastNote}</p>
      )}
      {days.length > 0 && <p className="trip-note">Temperatures in °{tempSymbol(units)}</p>}

      {/* Here vs there, right now. */}
      {showComparison && home && (
        <>
          <h3 className="trip-label">Here vs there</h3>
          <HereVsThere
            home={{ name: home.name, country: home.country, lat: home.lat, lon: home.lon }}
            dest={{ name: trip.name, country: trip.country, lat: trip.lat, lon: trip.lon }}
          />
        </>
      )}

      {/* The pack list: generated items first, then your own. */}
      <h3 className="trip-label">Pack list</h3>
      <ul className="trip-pack">
        {items.map((item) => (
          <li key={item.id}>
            <label className="trip-item">
              <input
                type="checkbox"
                checked={trip.packed.includes(item.id)}
                onChange={() => togglePacked(trip.id, item.id)}
              />
              <span>{item.label}</span>
            </label>
          </li>
        ))}
        {extraItems.map((item) => (
          <li key={item.id} className="trip-extra">
            <label className="trip-item">
              <input
                type="checkbox"
                checked={trip.packed.includes(item.id)}
                onChange={() => togglePacked(trip.id, item.id)}
              />
              <span>{item.label}</span>
            </label>
            <button
              className="trip-extra-x"
              onClick={() => removeExtraItem(trip.id, item.id)}
              aria-label={`Remove ${item.label}`}
            >
              ×
            </button>
          </li>
        ))}
      </ul>
      {days.length === 0 && <p className="trip-note">A basic list. It grows once the forecast is available.</p>}

      {/* Add your own item. */}
      <div className="trip-add-item">
        <input
          className="trip-add-input"
          placeholder="Add your own item…"
          value={draft}
          maxLength={60}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') submitItem()                // Enter adds it
          }}
        />
        <button className="trip-add-btn" onClick={submitItem}>
          Add
        </button>
      </div>

      {/* Notes. */}
      <h3 className="trip-label">Notes</h3>
      <textarea
        className="trip-notes"
        placeholder="Hotel, flight number, ideas…"
        value={trip.notes ?? ''}
        maxLength={1000}
        rows={3}
        onChange={(e) => setNotes(trip.id, e.target.value)}
      />

      {/* Two buttons: the flight (needs a home city) and the plain globe view. */}
      <div className="trip-actions">
        {home && (
          <button
            className="trip-globe"
            onClick={() => {
              // The plane takes off from the active city and lands at the destination.
              startFlight(
                { name: home.name, country: home.country, lat: home.lat, lon: home.lon },
                { name: trip.name, country: trip.country, lat: trip.lat, lon: trip.lon }
              )
              setView('globe')                                  // open the globe, which plays the flight
            }}
          >
            ✈ Show flight
          </button>
        )}
        <button
          className="trip-globe"
          onClick={() => {
            setPreviewCity({ name: trip.name, country: trip.country, lat: trip.lat, lon: trip.lon })
            setView('globe')
          }}
        >
          🌍 Show on globe
        </button>
      </div>
    </article>
  )
}

export default TripCard // lets TripsScreen import it