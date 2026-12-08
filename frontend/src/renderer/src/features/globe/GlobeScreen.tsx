import type { WeatherResponse } from '../../api/types'   // the contract types
import { useSettings } from '../../state/settings'       // the chosen units
import { useWeatherUi } from '../../state/weatherUi'     // selected day + action
import { getTheme } from '../../theme/conditionTheme'    // condition -> emoji icon
import { weekdayName } from '../../utils/format'         // "2026-12-04" -> "Friday"
import { convertSpeed, convertTemp, speedLabel, tempSymbol } from '../../utils/units' // unit conversion
import { hourLabel, nextHours, oneDecimal, placeLabel, whole } from '../../utils/weatherView' // display helpers
import AlertsBell from './AlertsBell'                    // the bell at the top right
import EarthGlobe from './EarthGlobe'                    // the 3D Earth
import SavedDrawer from './SavedDrawer'                  // the left drawer with the saved cities
import SearchBar from './SearchBar'                      // the search box at the top
import WeatherTint from './WeatherTint'                  // the soft weather glow over the globe
import './globe.css'                                     // styles for this screen

// The weather of the shown city arrives as a prop from App.
interface GlobeScreenProps {
  weather: WeatherResponse
}

function GlobeScreen({ weather }: GlobeScreenProps): React.JSX.Element {
  const { selectedDayIndex, selectDay } = useWeatherUi() // which day is picked + how to change it
  const units = useSettings((state) => state.units)      // °C or °F

  const day = weather.daily[selectedDayIndex]            // the picked day
  const isToday = selectedDayIndex === 0                 // today uses the live "current" data
  const condition = isToday ? weather.current.condition : day.condition
  const icon = getTheme(condition.code, condition.isDay).icon // emoji for the condition
  const hours = nextHours(weather)                       // the six hours for the hourly list

  // Shortcut: convert a number from the units the data came in to the units the user chose, then round it.
  const from = weather.units.temperature                 // the unit the backend used, e.g. "C"
  const t = (value: number): number => whole(convertTemp(value, from, units))

  return (
    <div className="globe-screen">
      {/* Layer 1: the globe fills the whole window, behind everything. */}
      <div className="globe-layer">
        {/* The weather code drives the rain, snow or mist patch over the shown city. */}
        <EarthGlobe weatherCode={condition.code} />
      </div>

      {/* The weather glow: above the globe, below the panels. */}
      <WeatherTint code={condition.code} isDay={condition.isDay} />

      {/* Layer 2: the panels. Each one is pinned to its own corner in the CSS. */}
      <div className="globe-overlay">
        {/* TOP LEFT: the current weather, with the hourly list underneath. */}
        <div className="col-left">
          <aside className="panel glass-dark panel-left">
            <div className="panel-location">📍 {placeLabel(weather.location)}</div>
            <div className="panel-temp">
              {t(isToday ? weather.current.temperature : day.tempMax)}°{tempSymbol(units)}
            </div>
            <div className="panel-headline">
              {icon} {isToday ? weather.current.headline : day.headline}
            </div>
            <p className="panel-summary">{isToday ? weather.current.summary : day.summary}</p>

            <div className="panel-stats">
              <span>💨 {whole(convertSpeed(weather.current.windSpeed, weather.units.speed, units))} {speedLabel(units)}</span>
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
                  <span className="hour-temp">{t(h.temperature)}°</span>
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
              <span className="forecast-temps">{t(d.tempMax)}° / {t(d.tempMin)}°</span>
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