import { useEffect, useState } from 'react'                    // React hooks
import './splash.css'                                          // styles and animations

const MIN_MS = 5000                                            // the splash stays at least this long
const FADE_MS = 600                                            // length of the fade-out
const TITLE = 'WeatherWise'                                    // letters appear one by one

// 46 stars with fixed positions (made once, so they never jump around).
const STARS = Array.from({ length: 46 }, (_, i) => {
  const a = Math.sin(i * 12.9898) * 43758.5453                 // a cheap repeatable "random" number
  const b = Math.sin(i * 78.233) * 12345.6789
  return {
    x: (a - Math.floor(a)) * 100,                              // left, in percent
    y: (b - Math.floor(b)) * 100,                              // top, in percent
    s: 1 + ((i * 7) % 3),                                      // size 1 to 3 px
    d: (i % 9) * 0.4                                           // twinkle delay in seconds
  }
})

interface SplashProps {
  ready: boolean                                               // true once the weather has loaded
  onDone: () => void                                           // called when the splash has faded away
}

function Splash({ ready, onDone }: SplashProps): React.JSX.Element {
  const [minDone, setMinDone] = useState(false)                // true after MIN_MS or after a skip
  const [leaving, setLeaving] = useState(false)                // true while fading out
  const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches // fewer animations

  // The minimum time.
  useEffect(() => {
    const id = setTimeout(() => setMinDone(true), MIN_MS)
    return () => clearTimeout(id)
  }, [])

  // Click or any key skips the waiting (the splash still waits for the weather).
  useEffect(() => {
    const skip = (): void => setMinDone(true)
    window.addEventListener('keydown', skip)
    return () => window.removeEventListener('keydown', skip)
  }, [])

  // Leave when both the time is up and the weather is here.
  useEffect(() => {
    if (!minDone || !ready) return undefined
    setLeaving(true)
    const id = setTimeout(onDone, FADE_MS)
    return () => clearTimeout(id)
  }, [minDone, ready, onDone])

  return (
    <div className={leaving ? 'sp sp-out' : 'sp'} onClick={() => setMinDone(true)}>
      {/* Soft colour glows behind everything. */}
      <div className="sp-glow sp-glow-a" />
      <div className="sp-glow sp-glow-b" />

      {/* Stars. */}
      {STARS.map((s, i) => (
        <span key={i} className="sp-star" style={{ left: `${s.x}%`, top: `${s.y}%`, width: s.s, height: s.s, animationDelay: `${s.d}s` }} />
      ))}

      <div className="sp-center">
        {/* The globe with its orbiting plane. */}
        <svg className="sp-globe" viewBox="-110 -110 220 220" aria-hidden="true">
          <defs>
            <radialGradient id="sp-ball" cx="35%" cy="30%" r="80%">
              <stop offset="0%" stopColor="#5fb4ff" />
              <stop offset="55%" stopColor="#1f5fb8" />
              <stop offset="100%" stopColor="#0a1c44" />
            </radialGradient>
            <radialGradient id="sp-halo" cx="50%" cy="50%" r="50%">
              <stop offset="70%" stopColor="rgba(124,196,255,0)" />
              <stop offset="100%" stopColor="rgba(124,196,255,0.35)" />
            </radialGradient>
          </defs>
          <circle r="78" fill="url(#sp-halo)" />
          <circle r="62" fill="url(#sp-ball)" />
          {/* Latitude lines. */}
          <g fill="none" stroke="rgba(255,255,255,0.28)" strokeWidth="1">
            <ellipse rx="62" ry="14" cy="-28" />
            <ellipse rx="62" ry="18" />
            <ellipse rx="62" ry="14" cy="28" />
          </g>
          {/* Longitude lines that flip over, so the globe seems to turn. */}
          <g fill="none" stroke="rgba(255,255,255,0.4)" strokeWidth="1.2">
            <ellipse className={still ? '' : 'sp-mer'} rx="62" ry="62" />
            <ellipse className={still ? '' : 'sp-mer'} rx="62" ry="62" style={{ animationDelay: '-2s' }} />
            <ellipse className={still ? '' : 'sp-mer'} rx="62" ry="62" style={{ animationDelay: '-4s' }} />
          </g>
          {/* The orbit (tilted) and the plane flying along it. */}
          <g transform="rotate(-22)">
            <ellipse rx="92" ry="26" fill="none" stroke="rgba(255,255,255,0.35)" strokeWidth="1" strokeDasharray="3 5" />
            {!still && (
              <g>
                <path d="M 7 0 L -5 -4.5 L -3 0 L -5 4.5 Z" fill="#fff" />
                <animateMotion dur="5.5s" repeatCount="indefinite" rotate="auto" path="M -92 0 a 92 26 0 1 1 184 0 a 92 26 0 1 1 -184 0" />
              </g>
            )}
          </g>
        </svg>

        {/* The title, letter by letter. */}
        <h1 className="sp-title" aria-label={TITLE}>
          {TITLE.split('').map((ch, i) => (
            <span key={i} style={{ animationDelay: `${0.35 + i * 0.06}s` }}>{ch}</span>
          ))}
        </h1>
        <p className="sp-tag">Weather, but beautiful.</p>

        {/* A bar that shimmers while the weather loads. */}
        <div className="sp-bar"><span /></div>
      </div>

      <p className="sp-hint">Click to skip</p>
    </div>
  )
}

export default Splash // lets App.tsx import it