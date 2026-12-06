import type { HourlyForecast, WeatherResponse } from '../../api/types' // the contract types
import { useWeatherUi } from '../../state/weatherUi'     // selected day + action
import { getTheme } from '../../theme/conditionTheme'    // condition -> emoji icon
import { weekdayName } from '../../utils/format'         // "2026-12-04" -> "Friday"
import EarthGlobe from './EarthGlobe'                    // the 3D Earth
import SearchBar from './SearchBar'                      // the search box at the top
import AlertsBell from './AlertsBell'                    // the bell at the top right
import SavedDrawer from './SavedDrawer'                  // the left drawer with the saved cities
import './globe.css'                                     // styles for this screen
import WeatherTint from './WeatherTint'                  // the soft weather glow over the globe

// The weather of the shown city arrives as a prop from App.
interface GlobeScreenProps {
  weather: WeatherResponse
}

// Rounds to a whole number: 22.5 -> 23 (the real data is untouched, only the display is rounded).
const whole = (n: number): number => Math.round(n)

// Rounds to one decimal: 0.64 -> 0.6 (used for the UV index).
const oneDecimal = (n: number): number => Math.round(n * 10) / 10

// Turns "2026-12-06T14:00:00+05:30" into "2 PM". We read the hour straight from the text,
// because that hour is already the city's own local time (no time zone maths needed).
function hourLabel(time: string): string {
  const match = /T(\d{2}):/.exec(time)                   // find the two digits after the "T"
  if (!match) return ''                                  // unexpected format: show nothing
  const h = Number(match[1])                             // 0 to 23
  const suffix = h >= 12 ? 'PM' : 'AM'                   // before noon = AM
  return `${h % 12 === 0 ? 12 : h % 12} ${suffix}`       // 0 -> "12 AM", 13 -> "1 PM"
}

// Picks the next six hours from "now" onwards. Works even if the list starts at midnight.
function nextHours(weather: WeatherResponse): HourlyForecast[] {
  const nowHour = weather.current.time.slice(0, 13)      // "2026-12-06T14" = date and hour of right now
  const upcoming = weather.hourly.filter((h) => h.time.slice(0, 13) >= nowHour) // keep this hour and later
  return (upcoming.length > 0 ? upcoming : weather.hourly).slice(0, 6) // fall back to the start of the list
}

function GlobeScreen({ weather }: GlobeScreenProps): React.JSX.Element {
  const { selectedDayIndex, selectDay } = useWeatherUi() // which day is picked + how to change it

  const day = weather.daily[selectedDayIndex]            // the picked day
  const isToday = selectedDayIndex === 0                 // today uses the live "current" data
  const condition = isToday ? weather.current.condition : day.condition
  const icon = getTheme(condition.code, condition.isDay).icon // emoji for the condition
  const unit = weather.units.temperature                 // "C"

  // Show "Ashta, IN"; if there is no country, show only the name; if there is no name, show the coordinates.
  const place = [weather.location.name, weather.location.country].filter(Boolean).join(', ')
  const placeLabel = place || `${weather.location.lat}, ${weather.location.lon}`

  const hours = nextHours(weather)                       // the six hours for the hourly list

  return (
    <div className="globe-screen">
      {/* Layer 1: the globe fills the whole window, behind everything. */}
           <div className="globe-layer">
        <EarthGlobe />
      </div>

      {/* The weather glow: above the globe, below the panels. */}
      <WeatherTint code={condition.code} isDay={condition.isDay} />
      {/* Layer 2: the panels. Each one is pinned to its own corner in the CSS. */}
      <div className="globe-overlay">
        {/* TOP LEFT: the current weather, with the hourly list underneath. */}
        <div className="col-left">
          <aside className="panel glass-dark panel-left">
            <div className="panel-location">📍 {placeLabel}</div>
            <div className="panel-temp">
              {whole(isToday ? weather.current.temperature : day.tempMax)}°{unit}
            </div>
            <div className="panel-headline">
              {icon} {isToday ? weather.current.headline : day.headline}
            </div>
            <p className="panel-summary">{isToday ? weather.current.summary : day.summary}</p>

            <div className="panel-stats">
              <span>💨 {whole(weather.current.windSpeed)} {weather.units.speed}</span>
              <span>💧 {whole(weather.current.humidity)}%</span>
              <span>☀️ UV {oneDecimal(weather.current.uvIndex)}</span>
            </div>

            {/* Alert chip: only appears when the data contains at least one alert. */}
            {weather.alerts.length > 0 && (
              <div className="panel-alert">⚠️ {weather.alerts[0].headline}</div>
            )}
          </aside>

          {/* The hourly list: hidden when the backend sent no hourly data. */}
          {hours.length > 0 && (
            <div className="panel glass-dark hourly">
              {hours.map((h, i) => (
                <div key={h.time} className="hour-row">
                  <span className="hour-time">{i === 0 ? 'Now' : hourLabel(h.time)}</span>
                  <span className="hour-icon">{getTheme(h.condition.code, h.condition.isDay).icon}</span>
                  <span className="hour-temp">{whole(h.temperature)}°</span>
                  <span className="hour-rain">💧 {whole(h.precipProbability)}%</span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* TOP CENTER: the search bar. */}
        <div className="search-wrap">
          <SearchBar />
        </div>

        {/* TOP RIGHT: the alerts bell. */}
        <AlertsBell alerts={weather.alerts} />

        {/* BOTTOM RIGHT: the 7-day forecast; clicking a row picks that day. */}
        <aside className="panel glass-dark panel-right">
          <div className="panel-title">7-day forecast</div>
          {weather.daily.map((d, index) => (
            <button
              key={d.date}
              className={index === selectedDayIndex ? 'forecast-row active' : 'forecast-row'}
              onClick={() => selectDay(index)}
            >
              <span className="forecast-day">{weekdayName(d.date)}</span>
              <span className="forecast-icon">{getTheme(d.condition.code, true).icon}</span>
              <span className="forecast-temps">{whole(d.tempMax)}° / {whole(d.tempMin)}°</span>
            </button>
          ))}
        </aside>
      </div>

      {/* Layer 3: the drawer and its "Cities" button, on top of everything else. */}
      <SavedDrawer />
    </div>
  )
}

export default GlobeScreen // lets App.tsx import it