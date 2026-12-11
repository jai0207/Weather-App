import type { WeatherResponse } from '../../api/types'   // contract types
import { useAmbient } from '../../state/ambient'         // is ambient mode open?
import { useFlight } from '../../state/flight'           // NEW: the last flight, for the replay button
import { useSettings } from '../../state/settings'       // chosen units
import { useWeatherUi } from '../../state/weatherUi'     // selected day
import { weekdayName } from '../../utils/format'         // date -> weekday
import { convertSpeed, convertTemp, speedLabel, tempSymbol } from '../../utils/units' // conversion
import { hourLabel, nextHours, oneDecimal, placeLabel, whole } from '../../utils/weatherView' // display helpers
import ConditionIcon from '../../components/ConditionIcon' // animated SVG weather icons
import AlertsBell from './AlertsBell'                    // alerts bell
import AmbientMode from './AmbientMode'                  // calm sound and cinema mode
import AntipodeButton from './AntipodeButton'            // other side of the Earth
import EarthGlobe from './EarthGlobe'                    // the 3D Earth
import SavedDrawer from './SavedDrawer'                  // saved cities drawer
import SearchBar from './SearchBar'                      // search box
import WeatherTint from './WeatherTint'                  // weather glow
import './globe.css'                                     // screen styles

interface GlobeScreenProps {
  weather: WeatherResponse                               // weather of the shown city
}

function GlobeScreen({ weather }: GlobeScreenProps): React.JSX.Element {
  const { selectedDayIndex, selectDay } = useWeatherUi() // picked day
  const units = useSettings((state) => state.units)      // °C or °F
  const ambient = useAmbient((state) => state.on)        // in ambient mode only the globe stays
  const flightTo = useFlight((state) => state.to)        // NEW: where the last flight went (null = none yet)
  const replay = useFlight((state) => state.replay)      // NEW: plays it again

  const day = weather.daily[selectedDayIndex]            // picked day's data
  const isToday = selectedDayIndex === 0                 // today uses live data
  const condition = isToday ? weather.current.condition : day.condition
  const hours = nextHours(weather)                       // coming hours

  const from = weather.units.temperature                 // backend's unit
  const t = (value: number): number => whole(convertTemp(value, from, units)) // convert and round

  return (
    <div className="globe-screen">
      {/* the globe, behind everything */}
      <div className="globe-layer">
        <EarthGlobe weatherCode={condition.code} />
      </div>

      {/* weather glow (hidden in ambient mode) */}
      {!ambient && <WeatherTint code={condition.code} isDay={condition.isDay} />}

      {/* panels (hidden in ambient mode) */}
      {!ambient && (
        <div className="globe-overlay">
          {/* top left: current weather and hours */}
          <div className="col-left">
            <aside className="panel glass-dark panel-left">
              <div className="panel-location">📍 {placeLabel(weather.location)}</div>
              <div className="panel-temp">
                {t(isToday ? weather.current.temperature : day.tempMax)}°{tempSymbol(units)}
              </div>
              <div className="panel-headline">
                <ConditionIcon code={condition.code} isDay={condition.isDay} size={24} />
                <span>{isToday ? weather.current.headline : day.headline}</span>
              </div>
              <p className="panel-summary">{isToday ? weather.current.summary : day.summary}</p>

              <div className="panel-stats">
                <span>💨 {whole(convertSpeed(weather.current.windSpeed, weather.units.speed, units))} {speedLabel(units)}</span>
                <span>💧 {whole(weather.current.humidity)}%</span>
                <span>☀️ UV {oneDecimal(weather.current.uvIndex)}</span>
              </div>

              {weather.alerts.length > 0 && (
                <div className="panel-alert">⚠️ {weather.alerts[0].headline}</div>
              )}
            </aside>

            {hours.length > 0 && (
              <div className="panel glass-dark hourly">
                {hours.map((h, i) => (
                  <div key={h.time} className="hour-row">
                    <span className="hour-time">{i === 0 ? 'Now' : hourLabel(h.time)}</span>
                    <span className="hour-icon">
                      <ConditionIcon code={h.condition.code} isDay={h.condition.isDay} size={20} />
                    </span>
                    <span className="hour-temp">{t(h.temperature)}°</span>
                    <span className="hour-rain">💧 {whole(h.precipProbability)}%</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* top center: search and the antipode button */}
          <div className="search-wrap">
            <SearchBar />
          </div>
          <AntipodeButton />

          {/* NEW: replays the last plane flight (below the antipode button) */}
          {flightTo && (
            <button
              onClick={replay}
              style={{ position: 'absolute', top: 124, left: '50%', transform: 'translateX(-50%)', zIndex: 15, pointerEvents: 'auto', padding: '8px 16px', borderRadius: 999, cursor: 'pointer', color: '#fff', background: 'rgba(10, 20, 40, 0.88)', border: '1px solid rgba(255, 255, 255, 0.25)' }}
            >
              ↻ Replay flight to {flightTo.name}
            </button>
          )}

          {/* top right: alerts */}
          <AlertsBell alerts={weather.alerts} />

          {/* bottom right: 7-day forecast */}
          <aside className="panel glass-dark panel-right">
            <div className="panel-title">7-day forecast</div>
            {weather.daily.map((d, index) => (
              <button
                key={d.date}
                className={index === selectedDayIndex ? 'forecast-row active' : 'forecast-row'}
                onClick={() => selectDay(index)}
              >
                <span className="forecast-day">{weekdayName(d.date)}</span>
                <span className="forecast-icon">
                  <ConditionIcon code={d.condition.code} isDay={true} size={20} />
                </span>
                <span className="forecast-temps">{t(d.tempMax)}° / {t(d.tempMin)}°</span>
              </button>
            ))}
          </aside>
        </div>
      )}

      {/* saved cities drawer (hidden in ambient mode) */}
      {!ambient && <SavedDrawer />}

      {/* the Ambient button, or the cinema layer while ambient mode is open */}
      <AmbientMode code={condition.code} />
    </div>
  )
}

export default GlobeScreen // lets App.tsx import it