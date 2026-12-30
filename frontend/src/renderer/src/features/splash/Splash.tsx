import { useCallback, useEffect, useRef, useState } from 'react'
import type { WeatherResponse } from '../../api/types'
import welcomeRainBg from '../../assets/welcome-rain.jpg'
import ConditionIcon from '../../components/ConditionIcon'
import SoramiMark from '../../components/SoramiMark'
import type { SavedCity } from '../../state/locations'
import type { Units } from '../../state/settings'
import { convertSpeed, convertTemp, speedLabel, tempSymbol } from '../../utils/units'
import { oneDecimal, whole } from '../../utils/weatherView'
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
  const visibilityValue = weather
    ? units === 'imperial'
      ? `${oneDecimal(weather.current.visibility / 1.609344)} mi`
      : `${oneDecimal(weather.current.visibility)} km`
    : null
  const rainChance = weather?.daily[0]?.precipProbability ?? 0
  const cityClock = weather ? formatCityClock(weather.current.time, weather.location.timezone) : ''
  const visibleCities = savedCities.slice(0, 6)

  const details = weather
    ? [
        { label: 'Feels like', value: `${feelsValue}°${tempSymbol(units)}` },
        { label: 'Humidity', value: `${whole(weather.current.humidity)}%` },
        { label: 'Wind', value: `${windValue} ${speedLabel(units)}` },
        { label: 'Rain chance', value: `${whole(rainChance)}%` },
        { label: 'Pressure', value: `${whole(weather.current.pressure)} ${weather.units.pressure}` },
        { label: 'Visibility', value: visibilityValue ?? '' }
      ]
    : []

  return (
    <div className={leaving ? 'sp sp-out' : 'sp'} role="dialog" aria-modal="true" aria-label="Welcome to Sorami">
      {/* Moody raindrops-on-glass photography backdrop. */}
      <img className="sp-bg" src={welcomeRainBg} alt="" aria-hidden="true" />
      <div className="sp-scrim" aria-hidden="true" />

      {/* Top window drag strip for the frameless desktop shell. */}
      <div className="sp-drag" aria-hidden="true" />

      {/* Left atmospheric hero area. */}
      <section className="sp-hero">
        <header className="sp-brand-row">
          <div className="sp-brand-lockup">
            <SoramiMark size={30} className="sp-brand-mark" />
            <div className="sp-brand-copy">
              <span className="sp-brand">{BRAND}</span>
              <span className="sp-brand-sub">空見 &middot; Sky-watching</span>
            </div>
          </div>
          <span className="sp-greeting">{greetingText}</span>
        </header>

        {!ready || !weather ? (
          <div className="sp-loading">
            <p className="sp-loading-title">{BRAND}</p>
            <div className="sp-bar">
              <span />
            </div>
            <p className="sp-loading-text">Connecting to live atmosphere&hellip;</p>
          </div>
        ) : (
          <div className="sp-readout">
            <div className="sp-temp" aria-label={`${tempValue} degrees ${tempSymbol(units)}`}>
              {tempValue}&deg;
            </div>

            <div className="sp-place-block">
              <h1 className="sp-city">{weather.location.name}</h1>
              <p className="sp-clock">{cityClock || weather.current.headline}</p>
            </div>

            <div className="sp-condition-block">
              <ConditionIcon code={weather.current.condition.code} isDay={weather.current.condition.isDay} size={34} />
              <span className="sp-condition-label">{weather.current.condition.label}</span>
            </div>
          </div>
        )}
      </section>

      {/* Right smoky frosted-glass panel inspired by rain-on-glass console UI. */}
      <aside className="sp-panel">
        <div className="sp-panel-section">
          <h2 className="sp-section-title">Saved Locations</h2>
          <ul className="sp-cities" aria-label="Saved locations">
            {visibleCities.map((city) => {
              const isActive = city.id === activeCityId
              return (
                <li key={city.id}>
                  <button
                    type="button"
                    className={isActive ? 'sp-city-btn active' : 'sp-city-btn'}
                    onClick={() => onSelectCity(city.id)}
                  >
                    <span>{city.name}</span>
                    {isActive && <span className="sp-city-dot" aria-hidden="true" />}
                  </button>
                </li>
              )
            })}
          </ul>
        </div>

        <div className="sp-divider" aria-hidden="true" />

        <div className="sp-panel-section sp-details-section">
          <h2 className="sp-section-title">Weather Details</h2>
          {!ready || !weather ? (
            <p className="sp-details-loading">Loading current readings&hellip;</p>
          ) : (
            <dl className="sp-details">
              {details.map((row) => (
                <div key={row.label} className="sp-detail-row">
                  <dt>{row.label}</dt>
                  <dd>{row.value}</dd>
                </div>
              ))}
            </dl>
          )}
        </div>

        <div className="sp-divider" aria-hidden="true" />

        <footer className="sp-footer">
          <div className="sp-actions">
            <button type="button" className="sp-enter" onClick={handleEnter} disabled={!ready} autoFocus={ready}>
              <span>{onboardingDone ? 'Enter App' : 'Get Started'}</span>
              <span className="sp-arrow" aria-hidden="true">
                &rarr;
              </span>
            </button>
            {onboardingDone && (
              <button type="button" className="sp-setup" onClick={handlePersonalize} disabled={!ready}>
                Personalize
              </button>
            )}
          </div>
          {ready && <p className="sp-hint">Press Enter to continue</p>}
        </footer>
      </aside>
    </div>
  )
}

export default Splash
