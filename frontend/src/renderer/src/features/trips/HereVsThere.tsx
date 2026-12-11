import { useEffect, useState } from 'react'                    // React hooks
import { fetchWeather } from '../../api/weatherApi'            // our API client
import type { WeatherResponse } from '../../api/types'         // contract type
import { useSettings } from '../../state/settings'             // the chosen units
import ConditionIcon from '../../components/ConditionIcon'        // animated SVG weather icons
import { callStatus, formatDiff, hourIn, timeDifference } from '../../utils/hereVsThere' // comparison maths
import { clockTime } from '../../utils/sunMoon'                // "5:42 PM" in a zone
import { convertTemp, tempSymbol } from '../../utils/units'    // unit conversion
import { whole } from '../../utils/weatherView'               // rounds a number

// A place to compare.
interface Place {
  name: string                                                 // city name
  country?: string                                             // country code
  lat: number                                                  // latitude
  lon: number                                                  // longitude
}

interface HereVsThereProps {
  home: Place                                                  // the active city
  dest: Place                                                  // the trip destination
}

function HereVsThere({ home, dest }: HereVsThereProps): React.JSX.Element {
  const units = useSettings((s) => s.units)                    // °C or °F
  const [data, setData] = useState<{ home: WeatherResponse; dest: WeatherResponse } | null>(null) // both forecasts
  const [failed, setFailed] = useState(false)                  // true when a request failed
  const [now, setNow] = useState(() => new Date())             // the moment shown on the clocks

  // Load both places whenever one of them changes.
  useEffect(() => {
    let cancelled = false                                      // ignore outdated answers
    setData(null)                                              // forget the old pair
    setFailed(false)
    Promise.all([
      fetchWeather(home.lat, home.lon, 'metric', home.name, home.country),
      fetchWeather(dest.lat, dest.lon, 'metric', dest.name, dest.country)
    ])
      .then(([h, d]) => {
        if (!cancelled) setData({ home: h, dest: d })          // keep both
      })
      .catch(() => {
        if (!cancelled) setFailed(true)                        // show a short message
      })
    return () => {
      cancelled = true                                         // this request is now outdated
    }
  }, [home.lat, home.lon, home.name, home.country, dest.lat, dest.lon, dest.name, dest.country])

  // Keep the clocks right.
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 30_000)   // twice a minute
    return () => clearInterval(id)                             // stop when the card goes away
  }, [])

  if (failed) return <p className="trip-note">Couldn&rsquo;t load the comparison.</p>
  if (!data) return <p className="trip-note">Loading the comparison…</p>

  const from = data.home.units.temperature                     // unit the data came in
  const t = (value: number): number => whole(convertTemp(value, from, units)) // convert and round
  const homeTemp = t(data.home.current.temperature)            // temperature at home
  const destTemp = t(data.dest.current.temperature)            // temperature there
  const gap = destTemp - homeTemp                              // positive: warmer there

  // The time difference and the two clocks (both shown in the home zone, the destination shifted).
  const homeZone = data.home.location.timezone
  const diff = timeDifference(homeZone, data.dest.location.timezone, home.lon, dest.lon, now)
  const destMoment = new Date(now.getTime() + diff.hours * 3_600_000) // the clock time there
  const homeHour = hourIn(now, homeZone)
  const destHour = hourIn(destMoment, homeZone)
  const status = callStatus(homeHour, destHour)

  const callText: Record<typeof status, string> = {
    good: 'Good time to call: it is daytime in both places.',
    destAsleep: `It is night in ${dest.name}, so they are probably asleep.`,
    homeAsleep: `It is night in ${home.name}. A call now would be at your night.`,
    bothAsleep: 'It is night in both places.'
  }

  return (
    <div className="vs">
      <div className="vs-grid">
        {/* Home. */}
        <div className="vs-col">
          <span className="vs-where">{home.name}</span>
          <span className="vs-temp">
            <ConditionIcon code={data.home.current.condition.code} isDay={data.home.current.condition.isDay} size={24} />
            <span>{homeTemp}°{tempSymbol(units)}</span>
          </span>
          <span className="vs-time">{clockTime(now, homeZone)}</span>
        </div>
        {/* Destination. */}
        <div className="vs-col">
          <span className="vs-where">{dest.name}</span>
          <span className="vs-temp">
            <ConditionIcon code={data.dest.current.condition.code} isDay={data.dest.current.condition.isDay} size={24} />
            <span>{destTemp}°{tempSymbol(units)}</span>
          </span>
          <span className="vs-time">{clockTime(destMoment, homeZone)}</span>
        </div>
      </div>

      <p className="vs-line">
        🌡️ {gap === 0 ? 'Same temperature' : `${Math.abs(gap)}° ${gap > 0 ? 'warmer' : 'colder'} there`}
      </p>
      <p className="vs-line">
        🕒 {formatDiff(diff.hours)}
        {diff.estimated ? ' (approximate)' : ''}
      </p>
      <p className="vs-line">📞 {callText[status]}</p>
      {diff.estimated && (
        <p className="trip-note">The time difference is a guess from longitude until the weather server reports real time zones.</p>
      )}
    </div>
  )
}

export default HereVsThere // lets TripCard import it