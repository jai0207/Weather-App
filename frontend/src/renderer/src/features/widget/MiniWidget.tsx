import { useEffect, useRef, useState } from 'react'          // React hooks
import { fetchWeather } from '../../api/weatherApi'          // our API client
import type { WeatherResponse } from '../../api/types'       // contract type
import { useLocations } from '../../state/locations'         // the saved cities and the active one
import { useSettings } from '../../state/settings'           // the chosen units
import { getTheme } from '../../theme/conditionTheme'        // condition -> emoji icon
import { convertTemp, tempSymbol } from '../../utils/units'  // unit conversion
import { whole } from '../../utils/weatherView'              // rounds a number
import './widget.css'                                        // styles for the widget

const REFRESH_MS = 10 * 60 * 1000                            // refresh every 10 minutes

// Turns milliseconds into "MM:SS".
function formatMs(ms: number): string {
  const total = Math.ceil(Math.max(0, ms) / 1000)            // whole seconds, rounded up
  const m = Math.floor(total / 60)
  const s = total % 60
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
}

function MiniWidget(): React.JSX.Element {
  // The active saved city (the widget ignores a city that was only clicked on the globe).
  const city = useLocations((s) => s.savedCities.find((c) => c.id === s.activeCityId))
  const units = useSettings((s) => s.units)                  // °C or °F
  const [weather, setWeather] = useState<WeatherResponse | null>(null) // the data, once it arrives
  const [failed, setFailed] = useState(false)                // true when the last request failed
  const [tick, setTick] = useState(0)                        // bumped by the timer and the retry button
  const [focus, setFocus] = useState<FocusLive | null>(null) // the focus timer state from the main window
  const [now, setNow] = useState(Date.now())                 // only used to redraw the countdown
  const keyRef = useRef('')                                  // the place of the last request

  const lat = city?.lat                                      // plain numbers are safe effect inputs
  const lon = city?.lon

  // The main window and the widget are separate windows: when the main one saves
  // a new city or unit, this listener makes the widget read the saved data again.
  useEffect(() => {
    const onStorage = (e: StorageEvent): void => {
      if (e.key === 'weatherwise-locations') void useLocations.persist.rehydrate() // new city list or active city
      if (e.key === 'weatherwise-settings') void useSettings.persist.rehydrate()   // new units
    }
    window.addEventListener('storage', onStorage)            // fires when ANOTHER window changes storage
    return () => window.removeEventListener('storage', onStorage) // remove it when the widget goes away
  }, [])

  // Focus timer: ask once for the current state, then listen for changes.
  useEffect(() => {
    if (typeof window.api?.getFocus !== 'function') return undefined // plain browser: no timer
    void window.api.getFocus().then(setFocus)                // state at the moment the widget opened
    return window.api.onFocus(setFocus)                      // later changes; returns the "stop listening" function
  }, [])

  // Redraw every second, but only while the timer is running.
  const running = focus?.status === 'running'
  useEffect(() => {
    if (!running) return undefined
    setNow(Date.now())
    const id = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(id)                           // stop when it pauses or ends
  }, [running])

  // Timer: ask for a refresh every 10 minutes.
  useEffect(() => {
    const id = setInterval(() => setTick((n) => n + 1), REFRESH_MS)
    return () => clearInterval(id)                           // stop the timer
  }, [])

  // Loader: runs when the city changes, when the timer fires and when Retry is pressed.
  useEffect(() => {
    if (lat === undefined || lon === undefined) return       // no city: nothing to load
    const key = `${lat},${lon}`                              // identifies the place
    if (key !== keyRef.current) {
      keyRef.current = key                                   // a different city:
      setWeather(null)                                       // drop the old weather so it never shows under a new name
    }
    let cancelled = false                                    // ignore outdated answers
    fetchWeather(lat, lon, 'metric')                         // same request the main app makes
      .then((data) => {
        if (cancelled) return
        setWeather(data)                                     // show it
        setFailed(false)                                     // clear any error
      })
      .catch(() => {
        if (!cancelled) setFailed(true)                      // keep old data on screen, if any
      })
    return () => {
      cancelled = true                                       // this request is now outdated
    }
  }, [lat, lon, tick])

  // Clicking the body brings the full app forward.
  const openApp = (): void => {
    void window.api.showMainWindow()
  }

  // The countdown line: only while the timer runs or is paused.
  let focusLine: string | null = null
  if (focus && focus.status !== 'idle') {
    const left = focus.status === 'running' && focus.endAt !== null ? focus.endAt - now : focus.remainingMs
    const name = focus.phase === 'work' ? 'Focus' : 'Break'
    focusLine = `⏱ ${name} ${formatMs(left)}${focus.status === 'paused' ? ' (paused)' : ''}`
  }

  // Shows the middle part of the widget.
  let body: React.JSX.Element
  if (!city) {
    body = <div className="widget-msg">No city saved</div>  // every city was removed
  } else if (weather) {
    const from = weather.units.temperature                   // the unit the backend used, e.g. "C"
    const shown = whole(convertTemp(weather.current.temperature, from, units)) // converted and rounded
    const icon = getTheme(weather.current.condition.code, weather.current.condition.isDay).icon // emoji
    body = (
      <button className="widget-body" onClick={openApp} title="Open WeatherWise">
        <span className="widget-icon">{icon}</span>
        <span className="widget-temp">{shown}°{tempSymbol(units)}</span>
        <span className="widget-city">{city.name}</span>
        <span className="widget-headline">{weather.current.headline}</span>
        {focusLine && <span className="widget-focus">{focusLine}</span>}
      </button>
    )
  } else if (failed) {
    body = (
      <div className="widget-msg">
        <span>Can&rsquo;t load the weather</span>
        <button className="widget-retry" onClick={() => setTick((n) => n + 1)}>Retry</button>
      </div>
    )
  } else {
    body = <div className="widget-msg">Loading&hellip;</div>
  }

  return (
    <div className="widget">
      {/* The only part that drags the window. */}
      <div className="widget-bar">
        <span className="widget-title">WeatherWise</span>
        <button className="widget-close" onClick={() => void window.api.closeWidget()} title="Close widget">
          ✕
        </button>
      </div>
      {body}
    </div>
  )
}

export default MiniWidget // lets main.tsx load it