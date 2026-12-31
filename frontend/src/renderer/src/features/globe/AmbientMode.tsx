import { HeadphonesIcon, SparklesIcon, SunriseIcon } from '../../components/AppIcons'
import { useEffect, useState } from 'react'               // React hooks
import type { ConditionCode } from '../../api/types'      // weather codes
import { useAmbient } from '../../state/ambient'          // is ambient open? is the tour running?
import { useFocus } from '../../state/focus'              // NEW: the focus timer
import { useLocations } from '../../state/locations'      // shown city
import './ambient.css'                                    // styles

// Every mp3 in the sounds folder
const files = import.meta.glob('../../assets/sounds/*.mp3', {
  eager: true, query: '?url', import: 'default'
}) as Record<string, string>

// Recording for each kind of weather
const SOUND: Record<ConditionCode, string> = {
  clear: 'birds', partly_cloudy: 'birds', cloudy: 'wind', fog: 'wind',
  snow: 'wind', rain: 'rain', thunderstorm: 'thunder'
}

// NEW: turns milliseconds into "MM:SS".
function formatMs(ms: number): string {
  const total = Math.ceil(Math.max(0, ms) / 1000)         // whole seconds, rounded up
  const m = Math.floor(total / 60)
  const s = total % 60
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
}

function AmbientMode({ code }: { code: ConditionCode }): React.JSX.Element {
  const { on, setOn, touring, setTouring, dawn, setDawn } = useAmbient() // ambient, tour, and dawn chaser
  const focus = useFocus()
  const [now, setNow] = useState(() => new Date())
  const { savedCities, activeCityId, previewCity, visitedCities } = useLocations()
  const name = previewCity?.name ?? savedCities.find((c) => c.id === activeCityId)?.name ?? ''
  const url = files[`../../assets/sounds/${SOUND[code]}.mp3`]

  // Count unique earned night-light cities (saved + visited) for Fog of War Earth.
  const litCount = new Set(
    [...savedCities, ...visitedCities].map((c) => `${Math.round(c.lat * 20)},${Math.round(c.lon * 20)}`)
  ).size

  // Leaving the Globe screen closes ambient mode
  useEffect(() => () => setOn(false), [setOn])

  // Play with a gentle fade in
  useEffect(() => {
    if (!on || !url) return undefined
    const audio = new Audio(url)
    audio.loop = true                                     // repeat
    audio.volume = 0                                      // start silent
    audio.play().catch((e) => console.warn('Sound could not play', e))
    const fade = setInterval(() => {
      audio.volume = Math.min(0.4, audio.volume + 0.02)   // rise to 0.4
    }, 100)
    return () => {
      clearInterval(fade)
      audio.pause()
    }
  }, [on, url])

  // Clock and Esc key
  useEffect(() => {
    if (!on) return undefined
    const t0 = setTimeout(() => setNow(new Date()), 0)
    const tick = setInterval(() => setNow(new Date()), 1000)
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') setOn(false)                // Esc leaves (and stops the tour)
    }
    window.addEventListener('keydown', onKey)
    return () => {
      clearTimeout(t0)
      clearInterval(tick)
      window.removeEventListener('keydown', onKey)
    }
  }, [on, setOn])

  if (!on) {
    return (
      <button className="ambient-start" onClick={() => setOn(true)}>
        <HeadphonesIcon size={15} /> Ambient
      </button>
    )
  }

  // NEW: the countdown line, only while the timer runs or is paused.
  let focusLine: string | null = null
  if (focus.status !== 'idle') {
    const left = focus.status === 'running' && focus.endAt !== null ? focus.endAt - now.getTime() : focus.remainingMs
    const label = focus.phase === 'work' ? 'Focus' : 'Break'
    focusLine = `${label} ${formatMs(left)}${focus.status === 'paused' ? ' (paused)' : ''}`
  }

  return (
    <div className="ambient">
      {/* NEW: thin countdown, top right, below the black bar. */}
      {focusLine && <div className="ambient-focus">{focusLine}</div>}
      <div className="ambient-text">
        <div className="ambient-clock">{now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</div>
        <div className="ambient-city">
          {dawn ? 'Chasing Sunrise (6 AM)' : name}
        </div>
        <div className="ambient-lit">
          <SparklesIcon size={13} /> {litCount} {litCount === 1 ? 'city' : 'cities'} lit
        </div>
        {!url && <div>Missing {SOUND[code]}.mp3</div>}
      </div>

      {/* Bottom-right control strip: Dawn Chaser, World Tour, and Exit */}
      <div className="ambient-controls">
        <button className={dawn ? 'ambient-ctrl active' : 'ambient-ctrl'} onClick={() => setDawn(!dawn)}>
          {dawn ? '■ Stop dawn' : <><SunriseIcon size={14} /> Dawn Chaser</>}
        </button>
        <button className={touring ? 'ambient-ctrl active' : 'ambient-ctrl'} onClick={() => setTouring(!touring)}>
          {touring ? '■ Stop tour' : '▶ Tour'}
        </button>
        <button className="ambient-ctrl" onClick={() => setOn(false)}>
          Exit (Esc)
        </button>
      </div>
    </div>
  )
}

export default AmbientMode