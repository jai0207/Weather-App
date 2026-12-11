import { useEffect, useMemo, useState } from 'react'            // React hooks
import { fetchWeather } from '../../api/weatherApi'             // our API client
import type { DailyForecast } from '../../api/types'            // one forecast day
import { useLocations } from '../../state/locations'            // saved cities + the preview action
import { useSettings } from '../../state/settings'              // the chosen units
import { useTrips } from '../../state/trips'                    // trip destinations
import { useView } from '../../state/view'                      // switch screens
import ConditionIcon from '../../components/ConditionIcon'        // animated SVG weather icons
import { MOODS, rankPlaces, type Mood } from '../../utils/bestDestination' // the ranking
import { countryName } from '../../utils/country'               // "JP" -> "Japan"
import { dayNumber, todayString } from '../../utils/tripInfo'   // date helpers
import { convertTemp, tempSymbol } from '../../utils/units'     // unit conversion
import { weekdayName } from '../../utils/format'                // "2026-12-10" -> "Thursday"
import { whole } from '../../utils/weatherView'                // rounds a number

const MAX_PLACES = 15                                           // never ask for more forecasts than this
const MAX_AGE_MS = 10 * 60 * 1000                               // an answer younger than 10 minutes is fresh
const SHOWN = 5                                                 // how many places the list shows

// A place that may be ranked.
interface Candidate {
  key: string                                                   // identifies the position
  name: string
  country?: string
  lat: number
  lon: number
}

// Forecasts we already have, so switching screens does not download everything again.
const cache = new Map<string, { at: number; days: DailyForecast[] }>()

function BestDestination(): React.JSX.Element | null {
  const units = useSettings((s) => s.units)                     // °C or °F
  const savedCities = useLocations((s) => s.savedCities)        // saved cities
  const setPreviewCity = useLocations((s) => s.setPreviewCity)  // choose the place on the globe
  const trips = useTrips((s) => s.trips)                        // planned trips
  const setView = useView((s) => s.setView)                     // switch screens

  const [mood, setMood] = useState<Mood>('sunny')               // what the user is looking for
  const [data, setData] = useState<Record<string, DailyForecast[]>>({}) // forecasts by place key
  const [loading, setLoading] = useState(true)                  // true while requests run

  // Saved cities and upcoming trip destinations, without duplicates.
  const places = useMemo<Candidate[]>(() => {
    const seen = new Set<string>()
    const list: Candidate[] = []
    const today = dayNumber(todayString())
    const add = (name: string, country: string | undefined, lat: number, lon: number): void => {
      const key = `${lat.toFixed(2)},${lon.toFixed(2)}`          // about 1 km precision
      if (seen.has(key) || list.length >= MAX_PLACES) return    // skip repeats and stop at the limit
      seen.add(key)
      list.push({ key, name, country, lat, lon })
    }
    savedCities.forEach((c) => add(c.name, c.country, c.lat, c.lon))
    trips.filter((t) => dayNumber(t.end) >= today).forEach((t) => add(t.name, t.country, t.lat, t.lon))
    return list
  }, [savedCities, trips])

  // Load the forecasts that are missing or old.
  useEffect(() => {
    let cancelled = false                                       // ignore outdated answers
    const now = Date.now()
    const snapshot = (): Record<string, DailyForecast[]> => {   // everything the cache knows about these places
      const out: Record<string, DailyForecast[]> = {}
      places.forEach((p) => {
        const hit = cache.get(p.key)
        if (hit) out[p.key] = hit.days
      })
      return out
    }
    setData(snapshot())                                         // show what we already have
    const need = places.filter((p) => {
      const hit = cache.get(p.key)
      return !hit || now - hit.at > MAX_AGE_MS
    })
    if (need.length === 0) {
      setLoading(false)                                         // everything was fresh
      return undefined
    }
    setLoading(true)
    Promise.allSettled(need.map((p) => fetchWeather(p.lat, p.lon, 'metric', p.name, p.country))).then((results) => {
      results.forEach((r, i) => {
        if (r.status === 'fulfilled') cache.set(need[i].key, { at: Date.now(), days: r.value.daily })
      })
      if (cancelled) return
      setData(snapshot())
      setLoading(false)
    })
    return () => {
      cancelled = true                                          // the list changed meanwhile
    }
  }, [places])

  // The ranking for the chosen mood.
  const ranked = rankPlaces(
    places.filter((p) => data[p.key]).map((p) => ({ place: p, days: data[p.key] })),
    mood
  ).slice(0, SHOWN)

  const t = (value: number): number => whole(convertTemp(value, 'C', units)) // the data is metric

  return (
    <section className="best">
      <h2 className="best-title">Best destination</h2>
      <p className="trip-note">Your saved cities and trips, ranked by their best day in the next 7 days.</p>

      {/* The mood buttons. */}
      <div className="best-moods">
        {MOODS.map((m) => (
          <button key={m.id} className={m.id === mood ? 'best-mood active' : 'best-mood'} onClick={() => setMood(m.id)}>
            {m.label}
          </button>
        ))}
      </div>

      {/* The list. */}
      {loading && ranked.length === 0 && <p className="trip-note">Loading forecasts…</p>}
      {!loading && ranked.length === 0 && <p className="trip-note">No forecasts available right now.</p>}
      <ol className="best-list">
        {ranked.map((r, i) => (
          <li key={r.place.key} className="best-row">
            <span className="best-rank">{i + 1}</span>
            <div className="best-info">
              <span className="best-name">
                {r.place.name}
                {r.place.country ? `, ${countryName(r.place.country)}` : ''}
              </span>
              <span className="best-day">
                <span>{weekdayName(r.day.date)}</span>
                <ConditionIcon code={r.day.condition.code} isDay={true} size={18} />
                <span>{t(r.day.tempMax)}° / {t(r.day.tempMin)}°{tempSymbol(units)}</span>
              </span>
            </div>
            <span className="best-score">{r.score}</span>
            <button
              className="best-globe"
              onClick={() => {
                setPreviewCity({ name: r.place.name, country: r.place.country, lat: r.place.lat, lon: r.place.lon })
                setView('globe')
              }}
              aria-label={`Show ${r.place.name} on the globe`}
            >
              🌍
            </button>
          </li>
        ))}
      </ol>
      {loading && ranked.length > 0 && <p className="trip-note">Updating…</p>}
    </section>
  )
}

export default BestDestination // lets TripsScreen import it