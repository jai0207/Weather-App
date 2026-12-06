import type { WeatherResponse } from '../../api/types'   // the contract type
import { useWeatherUi } from '../../state/weatherUi'     // selected day + action
import { getTheme } from '../../theme/conditionTheme'    // condition -> emoji icon
import { weekdayName } from '../../utils/format'         // "2026-12-04" -> "Friday"
import EarthGlobe from './EarthGlobe'                    // the 3D Earth
import SavedDrawer from './SavedDrawer'                  // the left drawer with search and saved cities
import './globe.css'                                     // styles for this screen

// The weather of the shown city arrives as a prop from App.
interface GlobeScreenProps {
  weather: WeatherResponse
}

// Rounds to a whole number: 22.5 -> 23 (the real data is untouched, only the display is rounded).
const whole = (n: number): number => Math.round(n)

// Rounds to one decimal: 0.64 -> 0.6 (used for the UV index).
const oneDecimal = (n: number): number => Math.round(n * 10) / 10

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

  return (
    <div className="globe-screen">
      {/* Layer 1: the globe fills the whole window, behind everything. */}
      <div className="globe-layer">
        <EarthGlobe />
      </div>

      {/* Layer 2: the panels. pointer-events rules in the CSS keep the globe draggable. */}
      <div className="globe-overlay">
        {/* LEFT PANEL: details of the shown city and the picked day. */}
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

        {/* RIGHT PANEL: the 7-day forecast; clicking a row picks that day. */}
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