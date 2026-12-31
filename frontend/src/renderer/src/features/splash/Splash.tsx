import { useCallback, useEffect, useRef, useState } from 'react'
import type { WeatherResponse } from '../../api/types'
import welcomeSkyBg from '../../assets/welcome-sky.jpg'
import ConditionIcon from '../../components/ConditionIcon'
import SoramiMark from '../../components/SoramiMark'
import type { SavedCity } from '../../state/locations'
import type { Units } from '../../state/settings'
import { auroraTint } from '../../theme/auroraTint'
import { convertSpeed, convertTemp, speedLabel, tempSymbol } from '../../utils/units'
import { whole } from '../../utils/weatherView'
import './splash.css'

const FADE_MS = 450
const BRAND = 'Sorami'

function timeGreeting(): string {
  const hour = new Date().getHours()
  if (hour < 12) return 'Good morning'
  if (hour < 17) return 'Good afternoon'
  return 'Good evening'
}

// Formats the city's local date and time using its IANA timezone when available.
function formatCityClock(isoTime: string, timeZone: string): string {
  try {
    const date = new Date(isoTime)
    if (Number.isNaN(date.getTime())) return ''
    const dayPart = new Intl.DateTimeFormat('en-GB', {
      timeZone,
      weekday: 'long',
      day: 'numeric',
      month: 'short'
    }).format(date)
    const timePart = new Intl.DateTimeFormat('en-US', {
      timeZone,
      hour: 'numeric',
      minute: '2-digit'
    }).format(date)
    return `${dayPart} · ${timePart}`
  } catch {
    return ''
  }
}

interface SplashProps {
  ready: boolean
  weather: WeatherResponse | null
  displayName: string
  units: Units
  savedCities: SavedCity[]
  activeCityId: string
  onboardingDone: boolean
  onSelectCity: (id: string) => void
  onDone: () => void
  onPersonalize: () => void
}

function Splash({
  ready,
  weather,
  displayName,
  units,
  savedCities,
  activeCityId,
  onboardingDone,
  onSelectCity,
  onDone,
  onPersonalize
}: SplashProps): React.JSX.Element {
  const [leaving, setLeaving] = useState(false)
  const exitTimerRef = useRef<number | null>(null)
  const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches

  useEffect(() => {
    return () => {
      if (exitTimerRef.current !== null) window.clearTimeout(exitTimerRef.current)
    }
  }, [])

  const leaveWith = useCallback(
    (afterFade: () => void): void => {
      if (leaving) return
      setLeaving(true)
      exitTimerRef.current = window.setTimeout(afterFade, still ? 40 : FADE_MS)
    },
    [leaving, still]
  )

  const handleEnter = useCallback((): void => {
    if (!ready) return
    leaveWith(onDone)
  }, [ready, leaveWith, onDone])

  const handlePersonalize = useCallback((): void => {
    if (!ready) return
    leaveWith(onPersonalize)
  }, [ready, leaveWith, onPersonalize])

  // Allow pressing Enter from anywhere (unless already focused on another button) once ready.
  useEffect(() => {
    if (!ready || leaving) return undefined
    const onKeyDown = (e: KeyboardEvent): void => {
      if (e.key !== 'Enter') return
      if (document.activeElement?.tagName === 'BUTTON') return
      handleEnter()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [ready, leaving, handleEnter])

  const trimmedName = displayName.trim()
  const greetingText = trimmedName ? `${timeGreeting()}, ${trimmedName}` : timeGreeting()

  const tempValue = weather
    ? whole(convertTemp(weather.current.temperature, weather.units.temperature, units))
    : null
  const feelsValue = weather
    ? whole(convertTemp(weather.current.feelsLike, weather.units.temperature, units))
    : null
  const windValue = weather
    ? whole(convertSpeed(weather.current.windSpeed, weather.units.speed, units))
    : null
  const cityClock = weather ? formatCityClock(weather.current.time, weather.location.timezone) : ''
  const visibleCities = savedCities.slice(0, 5)

  const tint = weather ? auroraTint(weather.current.condition.code, weather.current.condition.isDay) : null
  const rootStyle = tint
    ? ({ '--sp-tint-a': tint[0], '--sp-tint-b': tint[1] } as React.CSSProperties)
    : undefined

  return (
    <div
      className={leaving ? 'sp sp-out' : 'sp'}
      style={rootStyle}
      role="dialog"
      aria-modal="true"
      aria-label="Welcome to Sorami"
    >
      {/* Crisp blue-hour cloud-horizon sky photograph. */}
      <img className="sp-bg" src={welcomeSkyBg} alt="" aria-hidden="true" />
      <div className="sp-aurora" aria-hidden="true" />
      <div className="sp-scrim" aria-hidden="true" />

      {/* Top window drag strip for the frameless desktop shell. */}
      <div className="sp-drag" aria-hidden="true" />

      {/* Whisper-quiet top greeting. */}
      <div className="sp-top">
        <span className="sp-greeting">{greetingText}</span>
      </div>

      {/* Centered floating editorial showcase over the open sky. */}
      <main className="sp-stage">
        <div className="sp-brand">
          <div className="sp-mark-halo" aria-hidden="true">
            <SoramiMark size={46} className="sp-mark" />
          </div>
          <h1 className="sp-wordmark">{BRAND}</h1>
          <p className="sp-tagline">空見 &middot; Sky-watching console</p>
        </div>

        {!ready || !weather ? (
          <div className="sp-loading">
            <div className="sp-bar">
              <span />
            </div>
            <p className="sp-loading-text">Reading live atmosphere&hellip;</p>
          </div>
        ) : (
          <>
            {/* Single sculptural glass weather capsule. */}
            <section className="sp-glass-card" aria-label="Current atmosphere">
              <div className="sp-now">
                <ConditionIcon
                  code={weather.current.condition.code}
                  isDay={weather.current.condition.isDay}
                  size={44}
                />
                <span className="sp-temp">
                  {tempValue}&deg;<small>{tempSymbol(units)}</small>
                </span>
              </div>

              <div className="sp-card-sep" aria-hidden="true" />

              <div className="sp-place">
                <span className="sp-city">{weather.location.name}</span>
                <span className="sp-clock">
                  {weather.current.condition.label}
                  {cityClock ? ` · ${cityClock}` : ''}
                </span>
              </div>

              <div className="sp-card-sep sp-sep-stats" aria-hidden="true" />

              <dl className="sp-mini-stats">
                <div>
                  <dt>Feels</dt>
                  <dd>{feelsValue}&deg;</dd>
                </div>
                <div>
                  <dt>Humidity</dt>
                  <dd>{whole(weather.current.humidity)}%</dd>
                </div>
                <div>
                  <dt>Wind</dt>
                  <dd>
                    {windValue} {speedLabel(units)}
                  </dd>
                </div>
              </dl>
            </section>

            {/* Quick-switch saved city pills. */}
            {visibleCities.length > 1 && (
              <div className="sp-cities" role="group" aria-label="Switch active city">
                {visibleCities.map((city) => {
                  const isActive = city.id === activeCityId
                  return (
                    <button
                      key={city.id}
                      type="button"
                      className={isActive ? 'sp-city-chip active' : 'sp-city-chip'}
                      onClick={() => onSelectCity(city.id)}
                    >
                      {isActive && <span className="sp-chip-dot" aria-hidden="true" />}
                      {city.name}
                    </button>
                  )
                })}
              </div>
            )}

            {/* Primary CTA row. */}
            <div className="sp-actions">
              <button type="button" className="sp-enter" onClick={handleEnter} autoFocus>
                <span>{onboardingDone ? 'Enter Sorami' : 'Get Started'}</span>
                <span className="sp-arrow" aria-hidden="true">
                  &rarr;
                </span>
              </button>
              {onboardingDone && (
                <button type="button" className="sp-setup" onClick={handlePersonalize}>
                  Personalize
                </button>
              )}
            </div>
          </>
        )}
      </main>

      <footer className="sp-bottom">
        {ready ? 'Press Enter to continue · Live Globe · Daily Landfall · Focus · Trips' : 'Connecting to local forecast service'}
      </footer>
    </div>
  )
}

export default Splash
