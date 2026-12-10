import { useEffect, useRef, useState } from 'react'      // React hooks
import { useSettings } from '../../state/settings'       // buddy settings
import { useView } from '../../state/view'               // current screen
import Buddy3D from './Buddy3D'                          // 3D GLB character viewer (SVG fallback)
import { bestTimeLine, buddyLine, type Code, type Hour } from './buddyRules' // what to say
import './buddy.css'                                     // looks and animations

interface BuddyProps {
  code: Code                                             // weather code
  isDay: boolean                                         // day or night
  hours: Hour[]                                          // coming hours
}

type Spots = Record<string, { x: number; y: number }>    // saved position per screen
const KEY = 'weatherwise-buddy-spots'                    // local storage key

// Reads saved positions; bad or missing data gives none
function loadSpots(): Spots {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? '{}') ?? {}
  } catch {
    return {}
  }
}

function Buddy({ code, isDay, hours }: BuddyProps): React.JSX.Element {
  const voice = useSettings((s) => s.buddyVoiceEnabled)  // may it speak?
  const view = useView((s) => s.view)                    // current screen
  const [open, setOpen] = useState(true)                 // bubble showing?
  const [hop, setHop] = useState(0)                      // click counter
  const [showBest, setShowBest] = useState(false)        // which tip is showing
  const [spots, setSpots] = useState<Spots>(loadSpots)   // saved positions
  const drag = useRef({ dx: 0, dy: 0, startX: 0, startY: 0, moved: false }) // drag info
  const weatherLine = buddyLine(code, isDay)             // weather sentence
  const line = showBest ? bestTimeLine(hours) : weatherLine // shown sentence
  const spot = spots[view]                               // position on this screen
  const astronaut = view === 'globe'                     // space suit
  const traveller = view === 'places'                    // travel outfit
  const variant = astronaut ? 'astronaut' : traveller ? 'traveller' : 'default'

  useEffect(() => {
    const rafId = requestAnimationFrame(() => {
      setShowBest(false)                                 // new weather resets the tip
      setOpen(true)                                      // and opens the bubble
    })
    return () => cancelAnimationFrame(rafId)
  }, [weatherLine])

  useEffect(() => {
    if (!open) return undefined                          // nothing to hide
    const id = setTimeout(() => setOpen(false), 6000)    // hide after 6 seconds
    return () => clearTimeout(id)                        // cancel old countdown
  }, [open, line, hop])

  useEffect(() => () => window.speechSynthesis.cancel(), []) // stop talking on removal

  // Remember where the press started
  const onDown = (e: React.PointerEvent<HTMLButtonElement>): void => {
    const box = e.currentTarget.getBoundingClientRect()
    drag.current = { dx: e.clientX - box.left, dy: e.clientY - box.top, startX: e.clientX, startY: e.clientY, moved: false }
    e.currentTarget.setPointerCapture(e.pointerId)       // keep getting move events
  }

  // Move the buddy while the button is held
  const onMove = (e: React.PointerEvent<HTMLButtonElement>): void => {
    const el = e.currentTarget
    if (!el.hasPointerCapture(e.pointerId)) return       // not pressing
    const d = drag.current
    if (!d.moved && Math.hypot(e.clientX - d.startX, e.clientY - d.startY) < 5) return // tiny shake = click
    d.moved = true
    const area = el.parentElement!.getBoundingClientRect() // the screen area
    // Position as a fraction of the free space, so resizing keeps it on screen
    const x = Math.min(1, Math.max(0, (e.clientX - area.left - d.dx) / (area.width - el.offsetWidth)))
    const y = Math.min(1, Math.max(0, (e.clientY - area.top - d.dy) / (area.height - el.offsetHeight)))
    setSpots((old) => ({ ...old, [view]: { x, y } }))
  }

  // Save once the buddy is dropped
  const onUp = (): void => {
    if (!drag.current.moved) return
    try {
      localStorage.setItem(KEY, JSON.stringify(spots))
    } catch {
      // saving failed: the position just lasts until restart
    }
  }

  const handleClick = (): void => {
    if (drag.current.moved) {
      drag.current.moved = false                         // this was a drag, not a click
      return
    }
    // First click on a closed bubble reopens it; otherwise switch tips
    const nextBest = open ? !showBest : showBest
    setShowBest(nextBest)
    setOpen(true)
    setHop((n) => n + 1)                                 // happy hop
    if (!voice) return
    window.speechSynthesis.cancel()
    const speech = new SpeechSynthesisUtterance(nextBest ? bestTimeLine(hours) : weatherLine)
    speech.pitch = 1.5                                   // cute voice
    window.speechSynthesis.speak(speech)
  }

  const sunny = code === 'clear' && isDay && !astronaut  // sunglasses
  const sleepy = code === 'cloudy' || code === 'fog'     // sleepy eyes

  // A dragged position replaces the CSS default
  const style: React.CSSProperties | undefined = spot && {
    left: `calc((100% - 124px) * ${spot.x})`,
    top: `calc((100% - 124px) * ${spot.y})`,
    right: 'auto',
    bottom: 'auto'
  }

  const svgFallback = (
    <span key={hop} className={hop ? 'buddy-hop' : ''}>
      <svg className={`buddy-body ${code}`} viewBox="0 0 100 100" width="96" height="96" overflow="visible">
        {/* backpacks */}
        {traveller && <rect x="68" y="46" width="26" height="38" rx="9" fill="#a0673c" />}
        {astronaut && <rect x="8" y="48" width="84" height="34" rx="10" fill="#9aa5b8" />}
        {/* body and visor */}
        <ellipse cx="50" cy="62" rx="34" ry="30" fill={astronaut ? '#eef2f7' : '#9fe3ff'} />
        {astronaut && <ellipse cx="50" cy="63" rx="28" ry="20" fill="#9fe3ff" />}
        {/* eyes */}
        {sunny ? (
          <path d="M28 52h19v9q-9 7-19 0zM53 52h19v9q-10 7-19 0zM46 54h8v3h-8z" fill="#14213d" />
        ) : (
          <g className="buddy-eyes" fill="#14213d">
            <ellipse cx="39" cy="57" rx="5" ry={sleepy ? 2 : 6} />
            <ellipse cx="61" cy="57" rx="5" ry={sleepy ? 2 : 6} />
          </g>
        )}
        {/* cheeks */}
        <circle cx="29" cy="68" r="4" fill="#ff9eb5" />
        <circle cx="71" cy="68" r="4" fill="#ff9eb5" />
        {/* mouth */}
        {code === 'thunderstorm' ? (
          <circle cx="50" cy="72" r="5" fill="#14213d" />
        ) : (
          <path d="M43 70q7 8 14 0" fill="none" stroke="#14213d" strokeWidth="3" strokeLinecap="round" />
        )}
        {/* helmet */}
        {astronaut && (
          <g stroke="#fff" strokeWidth="3">
            <circle cx="50" cy="60" r="40" fill="rgba(180,220,255,0.15)" />
            <path d="M50 20V6" />
            <circle cx="50" cy="5" r="4" fill="#ff6b6b" />
          </g>
        )}
        {/* hat and strap */}
        {traveller && code !== 'rain' && <path d="M18 40h64v6H18zM31 42q0-24 19-24t19 24z" fill="#d9a441" />}
        {traveller && <path d="M72 46Q84 66 70 82" fill="none" stroke="#a0673c" strokeWidth="5" />}
        {/* umbrella */}
        {code === 'rain' && !astronaut && (
          <path d="M14 32Q50-10 86 32ZM50 32v10" fill="#ff6b6b" stroke="#ff6b6b" strokeWidth="3" />
        )}
        {/* scarf */}
        {code === 'snow' && !astronaut && <path d="M22 77q28 14 56 0v8q-28 14-56 0zM64 84h9v14h-9z" fill="#ff6b6b" />}
      </svg>
    </span>
  )

  return (
    <button
      className={spot && spot.x < 0.3 ? 'buddy flip' : 'buddy'}
      style={style}
      onPointerDown={onDown}
      onPointerMove={onMove}
      onPointerUp={onUp}
      onClick={handleClick}
      aria-label={`Weather buddy: ${line}`}
    >
      {open && <span className="buddy-bubble">{line}</span>}
      <Buddy3D variant={variant} code={code} hop={hop} fallback={svgFallback} />
    </button>
  )
}

export default Buddy
