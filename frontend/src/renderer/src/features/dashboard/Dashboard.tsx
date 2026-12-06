import type { WeatherResponse } from '../../api/types'   // the contract type
import { useWeatherUi } from '../../state/weatherUi'     // our Zustand store
import { getTheme } from '../../theme/conditionTheme'    // condition -> background + icon
import { weekdayName } from '../../utils/format'         // "2026-12-04" -> "Friday"
import TemperatureCurve from './TemperatureCurve'  
import CityList from '../cities/CityList'                // the saved-city cards      // the curve component
import './dashboard.css'                                 // the styles for this screen

interface DashboardProps {
  weather: WeatherResponse
}

function Dashboard({ weather }: DashboardProps): React.JSX.Element {
  const { selectedDayIndex, selectDay } = useWeatherUi()                 // selected day + action
  const day = weather.daily[selectedDayIndex]                            // the picked day
  const condition = selectedDayIndex === 0 ? weather.current.condition : day.condition
  const theme = getTheme(condition.code, condition.isDay)                // background + icon
  const unit = weather.units.temperature                                 // "C"
  const temps = weather.daily.map((d) => d.tempMax)                      // one high per day, for the curve

  return (
    <div className="dashboard" style={{ background: theme.background }}>
      <section className="hero">
        <span className="hero-tag">Weather Forecast</span>
        <h1 className="hero-title">{selectedDayIndex === 0 ? weather.current.headline : day.headline}</h1>
        <p className="hero-summary">{selectedDayIndex === 0 ? weather.current.summary : day.summary}</p>
      </section>

      <div className="side">
        <aside className="main-card glass">
          <div className="card-location">📍 {weather.location.name}, {weather.location.country}</div>
          <div className="card-temp">
            {weather.current.temperature}°{unit}
          </div>
          <div className="card-stats">
            <span>💨 {weather.current.windSpeed} {weather.units.speed}</span>
            <span>💧 {weather.current.humidity}%</span>
          </div>
        </aside>
        <CityList />
      </div>


      {/* Bottom area: the curve on top, the weekday buttons underneath */}
      <div className="bottom">
        <TemperatureCurve temps={temps} selectedIndex={selectedDayIndex} />

        <nav className="week">
          {weather.daily.map((d, index) => (
            <button
              key={d.date}
              className={index === selectedDayIndex ? 'day active' : 'day'}
              onClick={() => selectDay(index)}
            >
              <span className="day-temp">{d.tempMax}°</span>
              <span className="day-icon">{getTheme(d.condition.code, true).icon}</span>
              <span className="day-name">{weekdayName(d.date)}</span>
            </button>
          ))}
        </nav>
      </div>
    </div>
  )
}

export default Dashboard