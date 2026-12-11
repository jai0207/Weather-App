import { useEffect, useState } from 'react' // React hooks
import type { WeatherResponse } from '../../api/types' // weather contract type
import { useFocus } from '../../state/focus' // the timer store
import { useSettings } from '../../state/settings' // chosen °C / °F unit
import ConditionIcon from '../../components/ConditionIcon' // animated SVG weather icons
import { soundNames } from '../../utils/focusAudio' // sounds found in assets/sounds
import { stormStageAt } from '../../utils/stormTimer' // storm-to-clear progression
import { convertTemp, tempSymbol } from '../../utils/units' // unit formatting
import { hourLabel, nextHours, whole } from '../../utils/weatherView' // next-hour glance
import WeatherParticles from '../effects/WeatherParticles' // subtle live weather atmosphere
import './focus.css' // styles for this screen

// Quick choices: focus minutes and break minutes.
const PRESETS = [
  { work: 25, brk: 5 },
  { work: 50, brk: 10 },
  { work: 15, brk: 3 }
]

const RING_RADIUS = 96
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS

// Turns milliseconds into "MM:SS".
function format(ms: number): string {
  const total = Math.ceil(ms / 1000)
  const m = Math.floor(total / 60)
  const s = total % 60
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
}

function FocusScreen({ weather }: { weather?: WeatherResponse | null }): React.JSX.Element {
  const f = useFocus()
  const units = useSettings((s) => s.units)
  const [now, setNow] = useState(() => Date.now())

  // Redraw 4x/sec while running, and once every 10s while idle so the desk clock stays current.
  useEffect(() => {
    const interval = f.status === 'running' ? 250 : 10_000
    const t0 = setTimeout(() => setNow(Date.now()), 0)
    const id = setInterval(() => setNow(Date.now()), interval)
    return () => {
      clearTimeout(t0)
      clearInterval(id)
    }
  }, [f.status])

  const left = f.status === 'running' && f.endAt !== null ? Math.max(0, f.endAt - now) : f.remainingMs
  const totalMs = (f.phase === 'work' ? f.workMin : f.breakMin) * 60_000
  const progress = totalMs > 0 ? Math.max(0, Math.min(1, left / totalMs)) : 0
  const dashOffset = RING_CIRCUMFERENCE * (1 - progress)
  const idle = f.status === 'idle'
  const stormActive = f.sound === 'storm'
  const stormStage = stormActive ? stormStageAt(1 - progress, f.phase) : null
  const activeCode = stormStage ? stormStage.code : weather?.current.condition.code
  const soundPlaying = f.status === 'running' && f.phase === 'work' && f.sound !== 'none'

  const clockDate = new Date(now)
  const clockStr = clockDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
  const dayStr = clockDate.toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' })

  const currentTemp = weather
    ? whole(convertTemp(weather.current.temperature, weather.units.temperature, units))
    : null
  const upcoming = weather ? nextHours(weather).slice(0, 3) : []

  const rootClass = [
    'focus',
    f.phase === 'break' ? 'is-break' : '',
    stormStage ? `is-storm-${stormStage.code}` : ''
  ]
    .filter(Boolean)
    .join(' ')

  return (
    <div className={rootClass}>
      {activeCode && <WeatherParticles code={activeCode} />}

      <div className="focus-stage">
        {/* Desk Standby top header: minimal clock + live city weather glance. */}
        <header className="focus-desk-top">
          <div className="focus-clock-wrap">
            <span className="focus-clock">{clockStr}</span>
            <span className="focus-date">{dayStr}</span>
          </div>
          {weather && currentTemp !== null && (
            <div className="focus-weather-pill">
              <ConditionIcon code={weather.current.condition.code} isDay={weather.current.condition.isDay} size={18} />
              <span>
                {weather.location.name} · {currentTemp}°{tempSymbol(units)} · {weather.current.headline}
              </span>
            </div>
          )}
        </header>

        <div className="focus-card">
          {/* Circular SVG progress ring around the countdown. */}
          <div className={f.status === 'running' ? 'focus-ring-wrap running' : 'focus-ring-wrap'}>
            <svg className="focus-ring-svg" viewBox="0 0 220 220" aria-hidden="true">
              <circle className="focus-ring-track" cx="110" cy="110" r={RING_RADIUS} />
              <circle
                className="focus-ring-fill"
                cx="110"
                cy="110"
                r={RING_RADIUS}
                strokeDasharray={RING_CIRCUMFERENCE}
                strokeDashoffset={dashOffset}
              />
            </svg>
            <div className="focus-ring-center">
              <div className="focus-phase">{f.phase === 'work' ? 'Focus' : 'Break'}</div>
              <div className="focus-time">{format(left)}</div>
              <div className="focus-status">
                {f.status === 'running' ? 'In session' : f.status === 'paused' ? 'Paused' : 'Ready'}
              </div>
            </div>
          </div>

          {stormStage && (
            <div className="focus-storm-pill">
              <ConditionIcon code={stormStage.code} isDay={true} size={18} />
              <span>{stormStage.label}</span>
            </div>
          )}

          {/* Start / Pause and Reset. */}
          <div className="focus-row">
            {f.status === 'running' ? (
              <button className="focus-btn main" onClick={f.pause}>Pause</button>
            ) : (
              <button className="focus-btn main" onClick={f.start}>
                {f.status === 'paused' ? 'Resume' : 'Start'}
              </button>
            )}
            <button className="focus-btn" onClick={f.reset}>Reset</button>
          </div>

          {/* Lengths: presets and custom numbers. */}
          <h2 className="focus-label">Length</h2>
          <div className="focus-row">
            {PRESETS.map((p) => (
              <button
                key={p.work}
                className={p.work === f.workMin && p.brk === f.breakMin ? 'focus-btn active' : 'focus-btn'}
                disabled={!idle}
                onClick={() => f.setDurations(p.work, p.brk)}
              >
                {p.work} / {p.brk}
              </button>
            ))}
          </div>
          <div className="focus-row">
            <label className="focus-field">
              Focus (min)
              <input
                type="number" min={1} max={180} value={f.workMin} disabled={!idle}
                onChange={(e) => f.setDurations(Number(e.target.value) || 1, f.breakMin)}
              />
            </label>
            <label className="focus-field">
              Break (min)
              <input
                type="number" min={1} max={60} value={f.breakMin} disabled={!idle}
                onChange={(e) => f.setDurations(f.workMin, Number(e.target.value) || 1)}
              />
            </label>
          </div>

          {/* Sound: Storm->Clear mode or individual ambient sounds, with equalizer bars when active. */}
          <h2 className="focus-label">Soundscape</h2>
          {soundNames.length === 0 ? (
            <p className="focus-note">No sounds found in assets/sounds.</p>
          ) : (
            <div className="focus-row">
              {['storm', 'none', ...soundNames].map((name) => {
                const active = name === f.sound
                const animating = active && soundPlaying
                const label = name === 'storm' ? '⛈️ Storm → Clear' : name === 'none' ? 'None' : name
                return (
                  <button
                    key={name}
                    className={active ? 'focus-btn active' : 'focus-btn'}
                    onClick={() => f.setSound(name)}
                    title={name === 'storm' ? 'Weather clears from storm to sunny birdsong as your focus ends' : undefined}
                  >
                    <span>{label}</span>
                    {animating && (
                      <span className="focus-eq" aria-hidden="true">
                        <i />
                        <i />
                        <i />
                      </span>
                    )}
                  </button>
                )
              })}
            </div>
          )}
          <input
            className="focus-volume" type="range" min={0} max={1} step={0.05}
            value={f.volume} onChange={(e) => f.setVolume(Number(e.target.value))}
            aria-label="Volume"
          />
          <p className="focus-note">Ambient audio stays on while switching screens. Press Alt+W to peek from anywhere.</p>
        </div>

        {/* Next 3 Hours Glance strip at the bottom for desk standby monitoring. */}
        {weather && upcoming.length > 0 && (
          <div className="focus-glance" aria-label="Next 3 hours weather">
            {upcoming.map((h) => {
              const hTemp = whole(convertTemp(h.temperature, weather.units.temperature, units))
              return (
                <div key={h.time} className="focus-glance-chip">
                  <span className="focus-glance-time">{hourLabel(h.time)}</span>
                  <ConditionIcon code={h.condition.code} isDay={h.condition.isDay} size={20} />
                  <span className="focus-glance-temp">
                    {hTemp}°{tempSymbol(units)}
                  </span>
                  <span className="focus-glance-rain">{whole(h.precipProbability)}%</span>
                </div>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}

export default FocusScreen