import { useEffect, useState } from 'react'               // React hooks
import type { ConditionCode } from '../../api/types'      // weather codes
import { useAmbient } from '../../state/ambient'          // is ambient open?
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

function AmbientMode({ code }: { code: ConditionCode }): React.JSX.Element {
  const { on, setOn } = useAmbient()                      // open / close
  const [now, setNow] = useState(new Date())              // clock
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
      if (e.key === 'Escape') setOn(false)                // Esc leaves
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

  return (
    <div className="ambient">
      <div className="ambient-text">
        <div className="ambient-clock">{now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</div>
        <div className="ambient-city">{name}</div>
        {!url && <div>Missing {SOUND[code]}.mp3</div>}
      </div>
      <button className="ambient-exit" onClick={() => setOn(false)}>
        Exit (Esc)
      </button>
    </div>
  )
}

export default AmbientMode