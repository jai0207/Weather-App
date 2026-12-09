import { useEffect, useState } from 'react'                    // React hooks
import { useFocus } from '../../state/focus'                   // the timer store
import { soundNames } from '../../utils/focusAudio'            // the sounds found in the folder
import './focus.css'                                           // styles for this screen

// Quick choices: focus minutes and break minutes.
const PRESETS = [
  { work: 25, brk: 5 },
  { work: 50, brk: 10 },
  { work: 15, brk: 3 }
]

// Turns milliseconds into "MM:SS".
function format(ms: number): string {
  const total = Math.ceil(ms / 1000)                           // whole seconds, rounded up
  const m = Math.floor(total / 60)
  const s = total % 60
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
}

function FocusScreen(): React.JSX.Element {
  const f = useFocus()                                         // all timer state and actions
  const [now, setNow] = useState(Date.now())                   // only used to redraw while running

  // Redraw four times a second while the timer runs.
  useEffect(() => {
    if (f.status !== 'running') return undefined
    const id = setInterval(() => setNow(Date.now()), 250)
    return () => clearInterval(id)                             // stop when paused or when leaving the screen
  }, [f.status])

  const left = f.status === 'running' && f.endAt !== null ? Math.max(0, f.endAt - now) : f.remainingMs
  const idle = f.status === 'idle'                             // lengths can only change when idle

  return (
    <div className="focus">
      <div className="focus-card">
        <div className="focus-phase">{f.phase === 'work' ? 'Focus' : 'Break'}</div>
        <div className="focus-time">{format(left)}</div>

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

        {/* Sound: plays only during a focus session. */}
        <h2 className="focus-label">Sound</h2>
        {soundNames.length === 0 ? (
          <p className="focus-note">No sounds found in assets/sounds.</p>
        ) : (
          <div className="focus-row">
            {['none', ...soundNames].map((name) => (
              <button
                key={name}
                className={name === f.sound ? 'focus-btn active' : 'focus-btn'}
                onClick={() => f.setSound(name)}
              >
                {name === 'none' ? 'None' : name}
              </button>
            ))}
          </div>
        )}
        <input
          className="focus-volume" type="range" min={0} max={1} step={0.05}
          value={f.volume} onChange={(e) => f.setVolume(Number(e.target.value))}
          aria-label="Volume"
        />
        <p className="focus-note">The sound plays during focus sessions and keeps going on other screens.</p>
      </div>
    </div>
  )
}

export default FocusScreen // lets App.tsx import it