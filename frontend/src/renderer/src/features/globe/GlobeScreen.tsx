import { useState } from 'react'
import type { WeatherResponse } from '../../api/types'
import { useAmbient } from '../../state/ambient'
import { useFlight } from '../../state/flight'
import { useSettings } from '../../state/settings'
import { useWeatherUi } from '../../state/weatherUi'
import { weekdayName } from '../../utils/format'
import { convertSpeed, convertTemp, speedLabel, tempSymbol } from '../../utils/units'
import { hourLabel, nextHours, oneDecimal, placeLabel, whole } from '../../utils/weatherView'
import ConditionIcon from '../../components/ConditionIcon'
import AlertsBell from './AlertsBell'
import AmbientMode from './AmbientMode'
import AntipodeButton from './AntipodeButton'
import EarthGlobe from './EarthGlobe'
import SavedDrawer from './SavedDrawer'
import SearchBar from './SearchBar'
import WeatherTint from './WeatherTint'
import './globe.css'

interface GlobeScreenProps {
  weather: WeatherResponse
}

type ForecastTab = 'hourly' | 'daily'

function GlobeScreen({ weather }: GlobeScreenProps): React.JSX.Element {
  const { selectedDayIndex, selectDay } = useWeatherUi()
  const units = useSettings((state) => state.units)
  const ambient = useAmbient((state) => state.on)
  const flightTo = useFlight((state) => state.to)
  const replay = useFlight((state) => state.replay)

  const [showClouds, setShowClouds] = useState(true)
  const [forecastOpen, setForecastOpen] = useState(false)
  const [tab, setTab] = useState<ForecastTab>('hourly')

  const day = weather.daily[selectedDayIndex]
  const isToday = selectedDayIndex === 0
  const condition = isToday ? weather.current.condition : day.condition
  const hours = nextHours(weather)

  const from = weather.units.temperature
  const t = (value: number): number => whole(convertTemp(value, from, units))

  return (
    <div className="globe-screen">
      {/* 3D Earth canvas fills the viewport cleanly */}
      <div className="globe-layer">
        <EarthGlobe weatherCode={condition.code} showClouds={showClouds} />
      </div>

      {/* Subtle weather edge tint (hidden in ambient mode) */}
      {!ambient && <WeatherTint code={condition.code} isDay={condition.isDay} />}

      {/* Minimal HUD overlay (hidden in ambient mode) */}
      {!ambient && (
        <div className="globe-overlay">
          {/* Top-left compact weather HUD with optional expandable Hourly / 7-Day forecast */}
          <div className="col-left">
            <aside className="panel glass-dark panel-left">
              <div className="panel-top">
                <div className="panel-location">📍 {placeLabel(weather.location)}</div>
                <button
                  className={forecastOpen ? 'panel-expand active' : 'panel-expand'}
                  onClick={() => setForecastOpen((o) => !o)}
                  aria-expanded={forecastOpen}
                  title="Toggle hourly & 7-day forecast"
                >
                  {forecastOpen ? 'Hide ▴' : 'Forecast ▾'}
                </button>
              </div>

              <div className="panel-hero">
                <span className="panel-temp">
                  {t(isToday ? weather.current.temperature : day.tempMax)}°{tempSymbol(units)}
                </span>
                <ConditionIcon code={condition.code} isDay={condition.isDay} size={36} />
              </div>

              <div className="panel-headline">
                <span>{isToday ? weather.current.headline : day.headline}</span>
              </div>

              <div className="panel-stats">
                <span>
                  💨 {whole(convertSpeed(weather.current.windSpeed, weather.units.speed, units))} {speedLabel(units)}
                </span>
                <span>💧 {whole(weather.current.humidity)}%</span>
                <span>☀️ UV {oneDecimal(weather.current.uvIndex)}</span>
              </div>

              {weather.alerts.length > 0 && (
                <div className="panel-alert">⚠️ {weather.alerts[0].headline}</div>
              )}

              {forecastOpen && (
                <div className="panel-drawer">
                  <div className="panel-tabs">
                    <button
                      className={tab === 'hourly' ? 'panel-tab active' : 'panel-tab'}
                      onClick={() => setTab('hourly')}
                    >
                      Next hours
                    </button>
                    <button
                      className={tab === 'daily' ? 'panel-tab active' : 'panel-tab'}
                      onClick={() => setTab('daily')}
                    >
                      7-Day
                    </button>
                  </div>

                  {tab === 'hourly' && hours.length > 0 && (
                    <div className="panel-list">
                      {hours.map((h, i) => (
                        <div key={h.time} className="hour-row">
                          <span className="hour-time">{i === 0 ? 'Now' : hourLabel(h.time)}</span>
                          <span className="hour-icon">
                            <ConditionIcon code={h.condition.code} isDay={h.condition.isDay} size={18} />
                          </span>
                          <span className="hour-temp">{t(h.temperature)}°</span>
                          <span className="hour-rain">💧 {whole(h.precipProbability)}%</span>
                        </div>
                      ))}
                    </div>
                  )}

                  {tab === 'daily' && (
                    <div className="panel-list">
                      {weather.daily.map((d, index) => (
                        <button
                          key={d.date}
                          className={index === selectedDayIndex ? 'forecast-row active' : 'forecast-row'}
                          onClick={() => selectDay(index)}
                        >
                          <span className="forecast-day">{weekdayName(d.date)}</span>
                          <span className="forecast-icon">
                            <ConditionIcon code={d.condition.code} isDay={true} size={18} />
                          </span>
                          <span className="forecast-temps">
                            {t(d.tempMax)}° / {t(d.tempMin)}°
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </aside>
          </div>

          {/* Unified top-center search & quick-action pill bar */}
          <div className="globe-top-bar">
            <div className="search-wrap">
              <SearchBar />
            </div>
            <div className="globe-pills">
              <AntipodeButton />
              <button
                className={showClouds ? 'globe-pill active' : 'globe-pill'}
                onClick={() => setShowClouds((c) => !c)}
                aria-pressed={showClouds}
                title={showClouds ? 'Hide drifting clouds' : 'Show drifting clouds'}
              >
                ☁️ Clouds
              </button>
              {flightTo && (
                <button className="globe-pill" onClick={replay} title={`Replay flight to ${flightTo.name}`}>
                  ↻ Replay
                </button>
              )}
            </div>
          </div>

          {/* Top-right alerts bell */}
          <AlertsBell alerts={weather.alerts} />
        </div>
      )}

      {/* Saved cities drawer & Ambient mode button */}
      {!ambient && <SavedDrawer />}
      <AmbientMode code={condition.code} />
    </div>
  )
}

export default GlobeScreen
