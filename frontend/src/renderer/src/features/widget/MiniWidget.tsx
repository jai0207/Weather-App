import { useEffect, useRef, useState } from 'react' // React hooks
import { fetchWeather } from '../../api/weatherApi' // our API client
import type { WeatherResponse } from '../../api/types' // contract type
import { useLocations } from '../../state/locations' // the saved cities and the active one
import { useSettings } from '../../state/settings' // the chosen units
import { auroraTint } from '../../theme/auroraTint' // weather-reactive aurora colors
import { getTheme } from '../../theme/conditionTheme' // condition -> gradient + accent
import ConditionIcon from '../../components/ConditionIcon' // animated SVG weather icon
import { convertTemp, tempSymbol } from '../../utils/units' // unit conversion
import { hourLabel, nextHours, whole } from '../../utils/weatherView' // rounding + next-hours helpers
import './widget.css' // styles for the widget

const REFRESH_MS = 10 * 60 * 1000 // refresh every 10 minutes

// Turns milliseconds into "MM:SS".
function formatMs(ms: number): string {
  const total = Math.ceil(Math.max(0, ms) / 1000)
  const m = Math.floor(total / 60)
  const s = total % 60
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
}

// Summarizes the most useful next weather cue for a quick desktop glance.
function microInsight(
  weather: WeatherResponse,
  fromUnit: WeatherResponse['units']['temperature'],
  toUnit: 'metric' | 'imperial'
): string {
  const upcoming = nextHours(weather)
  const rainHour = upcoming.find(
    (h) => h.precipProbability >= 40 || h.condition.code === 'rain' || h.condition.code === 'thunderstorm'
  )
  if (rainHour) {
    const when = rainHour === upcoming[0] ? 'now' : `~${hourLabel(rainHour.time)}`
    return `☔ Rain ${when} (${whole(rainHour.precipProbability)}%)`
  }
  const feels = whole(convertTemp(weather.current.feelsLike, fromUnit, toUnit))
  return `Feels ${feels}°${tempSymbol(toUnit)} · ${whole(weather.current.humidity)}% RH`
}

function MiniWidget(): React.JSX.Element {
  // The active saved city and full saved list (for cycling).
  const savedCities = useLocations((s) => s.savedCities)
  const activeCityId = useLocations((s) => s.activeCityId)
  const setActiveCity = useLocations((s) => s.setActiveCity)
  const city = savedCities.find((c) => c.id === activeCityId)
  const units = useSettings((s) => s.units) // °C or °F
  const [weather, setWeather] = useState<WeatherResponse | null>(null)
  const [failed, setFailed] = useState(false)
  const [tick, setTick] = useState(0)
  const [focus, setFocus] = useState<FocusLive | null>(null)
  const [now, setNow] = useState(() => Date.now())
  const keyRef = useRef('')

  const lat = city?.lat
  const lon = city?.lon

  // Sync city/unit changes between the main window and this widget window.
  useEffect(() => {
    const onStorage = (e: StorageEvent): void => {
      if (e.key === 'weatherwise-locations') void useLocations.persist.rehydrate()
      if (e.key === 'weatherwise-settings') void useSettings.persist.rehydrate()
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [])

  // Focus timer: ask once for the current state, then listen for live updates.
  useEffect(() => {
    if (typeof window.api?.getFocus !== 'function') return undefined
    void window.api.getFocus().then(setFocus)
    return window.api.onFocus(setFocus)
  }, [])

  // Tick every second while the timer is actively running.
  const running = focus?.status === 'running'
  useEffect(() => {
    if (!running) return undefined
    const t0 = setTimeout(() => setNow(Date.now()), 0)
    const id = setInterval(() => setNow(Date.now()), 1000)
    return () => {
      clearTimeout(t0)
      clearInterval(id)
    }
  }, [running])

  // Auto-refresh weather every 10 minutes.
  useEffect(() => {
    const id = setInterval(() => setTick((n) => n + 1), REFRESH_MS)
    return () => clearInterval(id)
  }, [])

  // Fetch weather whenever the active city, timer, or retry trigger updates.
  useEffect(() => {
    if (lat === undefined || lon === undefined) return
    const key = `${lat},${lon}`
    if (key !== keyRef.current) {
      keyRef.current = key
      setWeather(null)
    }
    let cancelled = false
    fetchWeather(lat, lon, 'metric')
      .then((data) => {
        if (cancelled) return
        setWeather(data)
        setFailed(false)
      })
      .catch(() => {
        if (!cancelled) setFailed(true)
      })
    return () => {
      cancelled = true
    }
  }, [lat, lon, tick])

  const openApp = (): void => {
    void window.api?.showMainWindow()
  }

  const cycleCity = (dir: -1 | 1): void => {
    if (savedCities.length < 2) return
    const idx = savedCities.findIndex((c) => c.id === activeCityId)
    const next = (idx + dir + savedCities.length) % savedCities.length
    setActiveCity(savedCities[next].id)
  }

  const theme = weather ? getTheme(weather.current.condition.code, weather.current.condition.isDay) : null
  const tint = weather ? auroraTint(weather.current.condition.code, weather.current.condition.isDay) : null

  const rootStyle: React.CSSProperties | undefined = theme && tint
    ? ({
        background: `radial-gradient(circle at 22% 24%, ${tint[0]}, transparent 58%), radial-gradient(circle at 82% 82%, ${tint[1]}, transparent 60%), ${theme.background}`,
        '--widget-accent': theme.accent
      } as React.CSSProperties)
    : undefined

  // Build focus status readout for the bottom companion strip.
  const phaseLabel = focus?.phase === 'break' ? 'Break' : 'Focus'
  let focusText = 'Focus ready'
  if (focus && focus.status !== 'idle') {
    const left = focus.status === 'running' && focus.endAt !== null ? focus.endAt - now : focus.remainingMs
    focusText = `${phaseLabel} ${formatMs(left)}${focus.status === 'paused' ? ' · Paused' : ''}`
  } else if (focus && focus.remainingMs > 0) {
    focusText = `${phaseLabel} ${formatMs(focus.remainingMs)}`
  }

  let body: React.JSX.Element
  if (!city) {
    body = <div className="widget-msg">No city saved</div>
  } else if (weather && theme) {
    const from = weather.units.temperature
    const shown = whole(convertTemp(weather.current.temperature, from, units))
    const insight = microInsight(weather, from, units)
    body = (
      <button className="widget-body" onClick={openApp} title="Open WeatherWise">
        <span className="widget-icon">
          <ConditionIcon code={weather.current.condition.code} isDay={weather.current.condition.isDay} size={40} />
        </span>
        <span className="widget-temp">{shown}°{tempSymbol(units)}</span>
        <span className="widget-city">{city.name}</span>
        <span className="widget-headline">{weather.current.headline}</span>
        <span className="widget-insight">{insight}</span>
      </button>
    )
  } else if (failed) {
    body = (
      <div className="widget-msg">
        <span>Can&rsquo;t load the weather</span>
        <button className="widget-retry" onClick={() => setTick((n) => n + 1)}>Retry</button>
      </div>
    )
  } else {
    body = <div className="widget-msg">Loading&hellip;</div>
  }

  return (
    <div className="widget" style={rootStyle}>
      <div className="widget-bar">
        <div className="widget-brand">
          <span className="widget-title">WeatherWise</span>
          <span className="widget-shortcut">Alt+W</span>
        </div>
        <div className="widget-actions">
          {savedCities.length > 1 && (
            <>
              <button className="widget-icon-btn" onClick={() => cycleCity(-1)} title="Previous city" aria-label="Previous city">
                ‹
              </button>
              <button className="widget-icon-btn" onClick={() => cycleCity(1)} title="Next city" aria-label="Next city">
                ›
              </button>
            </>
          )}
          <button className="widget-icon-btn" onClick={openApp} title="Open full app" aria-label="Open full app">
            ↗
          </button>
          <button className="widget-icon-btn widget-close" onClick={() => void window.api?.closeWidget()} title="Close widget" aria-label="Close widget">
            ✕
          </button>
        </div>
      </div>

      {body}

      <div className="widget-focus-bar">
        <span className={running ? 'widget-focus-dot running' : 'widget-focus-dot'} aria-hidden="true" />
        <span className="widget-focus-text">{focusText}</span>
        {typeof window.api?.sendFocusAction === 'function' && (
          <div className="widget-focus-btns">
            <button
              className="widget-mini-btn"
              onClick={() => window.api.sendFocusAction('toggle')}
              title={running ? 'Pause focus timer' : 'Start focus timer'}
              aria-label={running ? 'Pause focus timer' : 'Start focus timer'}
            >
              {running ? '⏸' : '▶'}
            </button>
            {focus && focus.status !== 'idle' && (
              <button
                className="widget-mini-btn"
                onClick={() => window.api.sendFocusAction('reset')}
                title="Reset focus timer"
                aria-label="Reset focus timer"
              >
                ↺
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  )
}

export default MiniWidget