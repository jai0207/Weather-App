
import { create } from 'zustand'                                       // builds the store
import { playChime, playSound, stopSound } from '../utils/focusAudio'  // sound helpers
import { stormStageAt } from '../utils/stormTimer'                     // storm-to-clear progression

export type Phase = 'work' | 'break'                                   // which part we are in
export type Status = 'idle' | 'running' | 'paused'                     // what the timer is doing

interface FocusState {
  phase: Phase                       // focus session or break
  status: Status                     // idle, running or paused
  workMin: number                    // length of a focus session in minutes
  breakMin: number                   // length of a break in minutes
  remainingMs: number                // time left (exact while idle or paused)
  endAt: number | null               // clock time when it ends (only while running)
  sound: string                      // chosen sound name, or "none"
  volume: number                     // 0 to 1
  setDurations: (work: number, brk: number) => void // change the lengths (only when idle)
  start: () => void                  // start or resume
  pause: () => void                  // pause
  reset: () => void                  // back to a fresh focus session
  setSound: (name: string) => void   // pick a sound
  setVolume: (v: number) => void     // change the volume
}

const MIN = 60 * 1000                                                  // one minute in milliseconds
const clamp = (n: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, n)) // keeps n in range

// Plays the sound only while a focus session is running; otherwise silence.
function syncSound(s: FocusState): void {
  if (s.status !== 'running' || s.phase !== 'work' || s.sound === 'none') {
    stopSound()
    return
  }
  if (s.sound === 'storm') {
    const total = s.workMin * MIN
    const left = s.endAt !== null ? Math.max(0, s.endAt - Date.now()) : s.remainingMs
    const elapsed = total > 0 ? 1 - left / total : 0
    playSound(stormStageAt(elapsed, s.phase).sound, s.volume)
    return
  }
  playSound(s.sound, s.volume)
}

// Shows a desktop notification (ignored if the system refuses).
function notify(text: string): void {
  try {
    new Notification('WeatherWise', { body: text })
  } catch {
    // no notifications available
  }
}

let timerId: ReturnType<typeof setInterval> | null = null              // the checking loop

// Checks four times a second whether the end time has passed (and updates Storm Timer stage audio).
function startLoop(): void {
  if (timerId !== null) return                                         // already checking
  timerId = setInterval(() => {
    const s = useFocus.getState()
    if (s.status === 'running' && s.endAt !== null && Date.now() >= s.endAt) {
      finish()
      return
    }
    if (s.sound === 'storm') syncSound(s)
  }, 250)
}

// Stops the checking loop.
function stopLoop(): void {
  if (timerId !== null) clearInterval(timerId)
  timerId = null
}

// A session ended: chime, notify, switch phase and wait for the user to press Start.
function finish(): void {
  stopLoop()
  const s = useFocus.getState()
  const next: Phase = s.phase === 'work' ? 'break' : 'work'            // the other phase
  useFocus.setState({
    phase: next,
    status: 'idle',
    endAt: null,
    remainingMs: (next === 'work' ? s.workMin : s.breakMin) * MIN
  })
  stopSound()
  playChime()
  notify(s.phase === 'work' ? 'Focus session done. Time for a break.' : 'Break over. Ready to focus?')
}

export const useFocus = create<FocusState>((set, get) => ({
  phase: 'work',
  status: 'idle',
  workMin: 25,
  breakMin: 5,
  remainingMs: 25 * MIN,
  endAt: null,
  sound: 'none',
  volume: 0.4,

  setDurations: (work, brk) => {
    if (get().status !== 'idle') return                                // never change a running timer
    const w = clamp(Math.round(work), 1, 180)                          // 1 to 180 minutes
    const b = clamp(Math.round(brk), 1, 60)                            // 1 to 60 minutes
    set({ workMin: w, breakMin: b, phase: 'work', remainingMs: w * MIN })
  },

  start: () => {
    if (get().status === 'running') return                             // already running
    set({ status: 'running', endAt: Date.now() + get().remainingMs })  // end time = now + time left
    startLoop()
    syncSound(get())
  },

  pause: () => {
    const { status, endAt } = get()
    if (status !== 'running' || endAt === null) return
    stopLoop()
    set({ status: 'paused', remainingMs: Math.max(0, endAt - Date.now()), endAt: null }) // keep the time left
    syncSound(get())
  },

  reset: () => {
    stopLoop()
    set({ phase: 'work', status: 'idle', endAt: null, remainingMs: get().workMin * MIN })
    syncSound(get())
  },

  setSound: (sound) => {
    set({ sound })
    syncSound(get())                                                   // switch the sound at once if running
  },

  setVolume: (volume) => {
    set({ volume })
    syncSound(get())                                                   // updates the playing volume
  }
}))

// Tells the main process (tray tooltip) and through it the widget what the timer is doing.
function report(): void {
  const { phase, status, endAt, remainingMs } = useFocus.getState()
  if (typeof window.api?.updateFocus === 'function') {                 // not available in a plain browser
    window.api.updateFocus({ phase, status, endAt, remainingMs })
  }
}

// Report on every change that matters (volume and sound changes are not needed there).
useFocus.subscribe((s, prev) => {
  if (s.phase !== prev.phase || s.status !== prev.status || s.endAt !== prev.endAt || s.remainingMs !== prev.remainingMs) {
    report()
  }
})

report() // and once at the start, so a reloaded window does not leave an old state in the main process