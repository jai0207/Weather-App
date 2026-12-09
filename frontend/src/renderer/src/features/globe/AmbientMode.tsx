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
  const { on, setOn, touring, setTouring } = useAmbient() // open / close, and the tour switch
  const focus = useFocus()                                // NEW: phase, status, end time, time left
  const [now, setNow] = useState(new Date())              // clock (also drives the countdown)
  const { savedCities, activeCityId, previewCity } = useLocations()
  const name = previewCity?.name ?? savedCities.find((c) => c.id === activeCityId)?.name ?? '' // shown city
  const url = files[`../../assets/sounds/${SOUND[code]}.mp3`] // file for this weather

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
    setNow(new Date())
    const tick = setInterval(() => setNow(new Date()), 1000)
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') setOn(false)                // Esc leaves (and stops the tour)
    }
    window.addEventListener('keydown', onKey)
    return () => {
      clearInterval(tick)
      window.removeEventListener('keydown', onKey)
    }
  }, [on, setOn])

  if (!on) {
    return (
      <button className="ambient-start" onClick={() => setOn(true)}>
        🎧 Ambient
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
        <div className="ambient-city">{name}</div>
        {!url && <div>Missing {SOUND[code]}.mp3</div>}
      </div>
      {/* Starts or stops the auto-tour. */}
      <button className="ambient-tour" onClick={() => setTouring(!touring)}>
        {touring ? '■ Stop tour' : '▶ Tour'}
      </button>
      <button className="ambient-exit" onClick={() => setOn(false)}>
        Exit (Esc)
      </button>
    </div>
  )
}

export default AmbientMode