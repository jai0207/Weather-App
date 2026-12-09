import { useEffect, useState } from 'react'               // React hooks
import type { ConditionCode } from '../../api/types'      // weather codes

// Starts a looping noise sound for the weather and returns a function that stops it
function startSound(code: ConditionCode): () => void {
  const ctx = new AudioContext()                          // the audio engine
  const buffer = ctx.createBuffer(1, ctx.sampleRate * 4, ctx.sampleRate) // 4 seconds
  const data = buffer.getChannelData(0)
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1  // white noise

  const source = ctx.createBufferSource()
  source.buffer = buffer
  source.loop = true                                      // repeat forever

  const wet = code === 'rain' || code === 'thunderstorm'  // rainy weather
  const filter = ctx.createBiquadFilter()
  filter.type = 'lowpass'                                 // remove harsh highs
  filter.frequency.value = wet ? 2500 : 450               // rain is brighter than wind

  const gain = ctx.createGain()
  gain.gain.value = 0.12                                  // keep it soft

  const wave = ctx.createOscillator()                     // slow swell, like gusts
  wave.frequency.value = 0.12
  const depth = ctx.createGain()
  depth.gain.value = 0.05
  wave.connect(depth).connect(gain.gain)

  source.connect(filter).connect(gain).connect(ctx.destination)
  source.start()
  wave.start()

  // Thunderstorms get a low rumble now and then
  const thunder = code === 'thunderstorm'
    ? window.setInterval(() => {
        const rumble = ctx.createBufferSource()
        rumble.buffer = buffer
        const low = ctx.createBiquadFilter()
        low.type = 'lowpass'
        low.frequency.value = 120                         // deep sound only
        const fade = ctx.createGain()
        fade.gain.setValueAtTime(0.9, ctx.currentTime)
        fade.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 3)
        rumble.connect(low).connect(fade).connect(ctx.destination)
        rumble.start()
        rumble.stop(ctx.currentTime + 3)
      }, 9000)
    : undefined

  return () => {
    window.clearInterval(thunder)                         // stop the rumbles
    void ctx.close()                                      // stop all sound
  }
}

function AmbientMode({ code }: { code: ConditionCode }): React.JSX.Element {
  const [on, setOn] = useState(false)                     // is ambient mode open?

  useEffect(() => (on ? startSound(code) : undefined), [on, code]) // sound follows the weather

  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') setOn(false)                // Esc leaves
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const button: React.CSSProperties = {
    position: 'absolute', padding: '8px 16px', borderRadius: 999, cursor: 'pointer', color: '#fff',
    background: 'rgba(10, 20, 40, 0.88)', border: '1px solid rgba(255, 255, 255, 0.25)'
  }

  if (!on) {
    return (
      <button style={{ ...button, left: 150, bottom: 24, zIndex: 30 }} onClick={() => setOn(true)}>
        🎧 Ambient
      </button>
    )
  }

  // A see-through layer above the panels and buddy, with a dark edge
  return (
    <div style={{ position: 'absolute', inset: 0, zIndex: 50, boxShadow: 'inset 0 0 200px 80px #000' }}>
      <div className="globe-screen" style={{ display: 'none' }} />
      <button style={{ ...button, right: 24, bottom: 24 }} onClick={() => setOn(false)}>
        Exit ambient
      </button>
    </div>
  )
}

export default AmbientMode