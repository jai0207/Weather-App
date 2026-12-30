import type { WeatherResponse } from '../../api/types'   // the contract type
import { useSettings } from '../../state/settings'       // the chosen units + the saved display name
import { useWeatherUi } from '../../state/weatherUi'     // selected day + action
import { getTheme } from '../../theme/conditionTheme'    // condition -> background + accent
import { weekdayName } from '../../utils/format'         // "2026-12-04" -> "Friday"
import { convertSpeed, convertTemp, speedLabel, tempSymbol } from '../../utils/units' // unit conversion
import { hourLabel, nextHours, oneDecimal, placeLabel, whole } from '../../utils/weatherView' // display helpers
import ConditionIcon from '../../components/ConditionIcon' // animated SVG weather icons
import { AlertIcon, DropletIcon, PinIcon, SunMiniIcon, WindIcon } from '../../components/AppIcons'
import CityList from '../cities/CityList'                // the saved-city cards
import WeatherParticles from '../effects/WeatherParticles' // subtle falling rain, snow or mist
import WeatherTint from '../globe/WeatherTint'           // the soft weather glow around the edges
import UpdatedLabel from '../shell/UpdatedLabel'         // "Updated 3 min ago"
import SunMoonCard from './SunMoonCard'                  // NEW: sunrise, sunset and moon phase
import TemperatureCurve from './TemperatureCurve'        // the curve component
import './dashboard.css'                                 // the styles for this screen

// The weather of the shown city arrives as a prop from App.
interface DashboardProps {
  weather: WeatherResponse
}

function Dashboard({ weather }: DashboardProps): React.JSX.Element {
  const { selectedDayIndex, selectDay } = useWeatherUi()                 // selected day + action
  const displayName = useSettings((state) => state.displayName)          // the name from Settings (may be empty)
  const units = useSettings((state) => state.units)                      // °C or °F
  const day = weather.daily[selectedDayIndex]                            // the picked day
  const isToday = selectedDayIndex === 0                                 // today uses the live "current" data
  const condition = isToday ? weather.current.condition : day.condition  // today's live condition or the day's forecast
  const theme = getTheme(condition.code, condition.isDay)                // background gradient + icon
  const hours = nextHours(weather)                                       // the next six hours
  const name = displayName.trim()                                        // ignore spaces at the ends

  // Shortcuts: convert a number from the units the data came in to the units the user chose, then round it.
  const from = weather.units.temperature                                 // the unit the backend used, e.g. "C"
  const t = (value: number): number => whole(convertTemp(value, from, units))
  const temps = weather.daily.map((d) => convertTemp(d.tempMax, from, units)) // one high per day, for the curve

  const dashboardStyle = {
    background: theme.background,
    '--weather-accent': theme.accent,
    '--weather-accent-soft': theme.accentSoft
  } as React.CSSProperties

  return (
    <div className="dashboard" style={dashboardStyle}>
      {/* Live atmospheric tint and weather particles behind the cards. */}
      <WeatherTint code={condition.code} isDay={condition.isDay} />
      <WeatherParticles code={condition.code} />

      {/* LEFT: the big headline, the summary and the next hours (animates on day/city change). */}
      <section key={`${weather.location.name}-${selectedDayIndex}`} className="hero">
        <span className="hero-tag">{name ? `Sorami · Welcome, ${name}` : 'Sorami · Sky-watching'}</span>
        <h1 className="hero-title">{isToday ? weather.current.headline : day.headline}</h1>
        <p className="hero-summary">{isToday ? weather.current.summary : day.summary}</p>
        <UpdatedLabel isStale={weather.meta?.isStale} />

        {/* The next hours: hidden when the backend sent no hourly data. */}
        {hours.length > 0 && (
          <div className="hourly-row">
            {hours.map((h, i) => (
              <div key={h.time} className="hour-tile">
                <span className="hour-tile-time">{i === 0 ? 'Now' : hourLabel(h.time)}</span>
                <span className="hour-tile-icon">
                  <ConditionIcon code={h.condition.code} isDay={h.condition.isDay} size={24} />
                </span>
                <span className="hour-tile-temp">{t(h.temperature)}°</span>
                <span className="hour-tile-rain">
                  <DropletIcon size={11} /> {whole(h.precipProbability)}%
                </span>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* RIGHT: the main card with the city, temperature and details, then sun and moon, then the saved-city cards. */}
      <div className="side">
        <aside className="main-card glass">
          <div className="card-location">
            <PinIcon size={13} /> {placeLabel(weather.location)}
          </div>
          <div className="card-temp-row">
            <div className="card-temp">
              {t(isToday ? weather.current.temperature : day.tempMax)}°{tempSymbol(units)}
            </div>
            <ConditionIcon code={condition.code} isDay={condition.isDay} size={46} />
          </div>
          {isToday && <div className="card-feels">Feels like {t(weather.current.feelsLike)}°</div>}
          <div className="card-stats">
            <span>
              <WindIcon size={13} /> {whole(convertSpeed(weather.current.windSpeed, weather.units.speed, units))} {speedLabel(units)}
            </span>
            <span>
              <DropletIcon size={13} /> {whole(weather.current.humidity)}%
            </span>
            <span>
              <SunMiniIcon size={13} /> UV {oneDecimal(weather.current.uvIndex)}
            </span>
          </div>

          {/* Alert chip: only appears when the data contains at least one alert. */}
          {weather.alerts.length > 0 && (
            <div className="card-alert">
              <AlertIcon size={13} /> {weather.alerts[0].headline}
            </div>
          )}
        </aside>

        {/* NEW: follows the selected day, in the city's time zone. */}
        <SunMoonCard
          date={day.date}
          lat={weather.location.lat}
          lon={weather.location.lon}
          timezone={weather.location.timezone}
        />

        <CityList />
      </div>

      {/* BOTTOM: the curve on top, the weekday buttons underneath. */}
      <div className="bottom">
        <TemperatureCurve temps={temps} selectedIndex={selectedDayIndex} />

        <nav className="week">
          {weather.daily.map((d, index) => (
            <button
              key={d.date}
              className={index === selectedDayIndex ? 'day active' : 'day'}
              onClick={() => selectDay(index)}
            >
              <span className="day-temp">{t(d.tempMax)}°</span>
              <span className="day-icon">
                <ConditionIcon code={d.condition.code} isDay={true} size={24} />
              </span>
              <span className="day-name">{weekdayName(d.date)}</span>
            </button>
          ))}
        </nav>
      </div>
    </div>
  )
}

export default Dashboard // lets App.tsx import it