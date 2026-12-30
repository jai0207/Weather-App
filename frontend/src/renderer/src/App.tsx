import { useCallback, useEffect, useRef, useState } from 'react' // React hooks
import { fetchWeather } from './api/weatherApi'        // our API client
import type { WeatherResponse } from './api/types'     // contract type
import { useFreshness } from './state/freshness'       // remembers when the weather arrived
import { useLocations, type PreviewCity } from './state/locations' // saved, active and preview city
import { useFocus } from './state/focus'                 // focus timer store (for widget actions)
import { useOnboarding } from './state/onboarding'     // NEW: has the welcome screen been done?
import { useSettings } from './state/settings'         // is the buddy switched on?
import { useWeatherUi } from './state/weatherUi'       // selected day
import { useView } from './state/view'                 // which screen is showing
import { auroraTint } from './theme/auroraTint'        // aurora colors for each weather
import { convertTemp, tempSymbol } from './utils/units' // tray weather unit formatting
import { nextHours, whole } from './utils/weatherView' // coming hours + rounded temp
import Buddy from './features/buddy/Buddy'             // the weather buddy
import Sidebar from './features/shell/Sidebar'         // the screen buttons
import Splash from './features/splash/Splash'          // the starting screen
import Welcome from './features/welcome/Welcome'       // NEW: the first-launch questions
import GlobeScreen from './features/globe/GlobeScreen' // the globe screen
import Dashboard from './features/dashboard/Dashboard' // the dashboard screen
import PlacesScreen from './features/places/PlacesScreen' // the places screen
import DailyScreen from './features/daily/DailyScreen'    // Daily Landfall + Special Cards Vault
import TripsScreen from './features/trips/TripsScreen' // the trips screen
import FocusScreen from './features/focus/FocusScreen' // the focus timer screen
import SettingsScreen from './features/settings/SettingsScreen' // the settings screen

type Status = 'loading' | 'ready' | 'error'            // state of a weather request

const REQUEST_TIMEOUT_MS = 10_000                      // give up after 10 seconds
const REFRESH_MS = 10 * 60 * 1000                      // weather is old after 10 minutes
const CHECK_MS = 60 * 1000                             // check age every minute
const RETRY_GAP_MS = 2 * 60 * 1000                     // wait 2 minutes between retries

// Fails a promise if it takes longer than "ms"
function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('The request took too long')), ms) // countdown
    promise.then(
      (value) => {
        clearTimeout(timer) // answered in time
        resolve(value)
      },
      (error) => {
        clearTimeout(timer) // failed early
        reject(error)
      }
    )
  })
}

// Floating loading / error message
const chipStyle: React.CSSProperties = {
  position: 'absolute', top: 44, left: '50%', transform: 'translateX(-50%)', zIndex: 60,
  display: 'flex', alignItems: 'center', gap: 12,
  padding: '8px 16px', borderRadius: 999, fontSize: 14, color: '#fff',
  background: 'rgba(10, 20, 40, 0.9)', border: '1px solid rgba(255, 255, 255, 0.18)'
}

// Retry buttons
const buttonStyle: React.CSSProperties = {
  padding: '6px 14px', borderRadius: 999, border: 'none', cursor: 'pointer',
  background: '#ffffff', color: '#0a1428', fontWeight: 600, fontSize: 13
}

function App(): React.JSX.Element {
  const [weather, setWeather] = useState<WeatherResponse | null>(null) // the weather data
  const [status, setStatus] = useState<Status>('loading')              // request state
  const [errorText, setErrorText] = useState('')                       // why it failed
  const [attempt, setAttempt] = useState(0)                            // bumped by Retry
  const [refreshTick, setRefreshTick] = useState(0)                    // bumped by the timer
  const [splashDone, setSplashDone] = useState(false)                  // true once the starting screen has gone
  const { savedCities, activeCityId, previewCity, setActiveCity } = useLocations() // cities
  const selectDay = useWeatherUi((state) => state.selectDay)           // reset the day
  const selectedDayIndex = useWeatherUi((state) => state.selectedDayIndex) // picked day
  const showBuddy = useSettings((state) => state.showBuddy)            // buddy on or off
  const displayName = useSettings((state) => state.displayName)        // greeting name for launch welcome
  const units = useSettings((state) => state.units)                    // °C or °F
  const onboardingDone = useOnboarding((state) => state.done)          // NEW: welcome screen finished?
  const replayOnboarding = useOnboarding((state) => state.replay)      // lets users revisit the 3-step setup
  const setUpdatedAt = useFreshness((state) => state.setUpdatedAt)     // record arrival time
  const view = useView((state) => state.view)                          // current screen

  const finishSplash = useCallback(() => setSplashDone(true), [])      // stable function for the splash
  const personalizeFromSplash = useCallback(() => {
    replayOnboarding()
    setSplashDone(true)
  }, [replayOnboarding])

  // Name shown in the messages
  const placeName = previewCity?.name ?? savedCities.find((c) => c.id === activeCityId)?.name ?? ''

  const quietRef = useRef(false)   // is this a background refresh?
  const lastKeyRef = useRef('')    // place of the last request
  const lastTryRef = useRef(0)     // time of the last refresh try

  // Timer: ask for a quiet refresh when the weather is old
  useEffect(() => {
    const id = setInterval(() => {
      const last = useFreshness.getState().updatedAt       // last arrival
      const now = Date.now()
      if (last === null) return                            // nothing loaded yet
      if (now - last < REFRESH_MS) return                  // still fresh
      if (now - lastTryRef.current < RETRY_GAP_MS) return  // tried recently
      lastTryRef.current = now
      quietRef.current = true                              // mark as quiet
      setRefreshTick((n) => n + 1)                         // run the loader
    }, CHECK_MS)
    return () => clearInterval(id)                         // stop the timer
  }, [])

  // Derive the active/previewed place once so effects never call setState synchronously when missing.
  const activeSaved = savedCities.find((c) => c.id === activeCityId)
  const activePlace: PreviewCity | null =
    previewCity ??
    (activeSaved ? { name: activeSaved.name, country: activeSaved.country, lat: activeSaved.lat, lon: activeSaved.lon } : null)

  // Loader: runs on city change, Retry and quiet refresh
  useEffect(() => {
    if (!activePlace) return

    const place = activePlace
    const key = `${place.lat},${place.lon}`                       // identifies the place
    const quiet = quietRef.current && key === lastKeyRef.current  // quiet only for the same place
    quietRef.current = false
    lastKeyRef.current = key

    if (!quiet) setStatus('loading')      // show the loading chip

    let cancelled = false                 // ignore outdated answers

    withTimeout(fetchWeather(place.lat, place.lon, 'metric', place.name, place.country), REQUEST_TIMEOUT_MS)
      .then((data) => {
        if (cancelled) return
        // Use the name and country we asked for
        setWeather({
          ...data,
          location: { ...data.location, name: place.name, country: place.country ?? data.location.country }
        })
        setStatus('ready')
        setUpdatedAt(Date.now())          // remember arrival time
        if (!quiet) selectDay(0)          // new city starts on today
      })
      .catch((error: unknown) => {
        if (cancelled) return
        if (quiet) return                 // background failures stay silent
        setStatus('error')
        setErrorText(error instanceof Error ? error.message : 'Something went wrong')
      })

    return () => {
      cancelled = true                    // this request is now outdated
    }
  }, [activePlace?.lat, activePlace?.lon, activePlace?.name, activePlace?.country, selectDay, setUpdatedAt, attempt, refreshTick])

  // Sync city/unit changes made from the floating Mini Widget (separate Electron window sharing localStorage).
  useEffect(() => {
    const onStorage = (e: StorageEvent): void => {
      if (e.key === 'weatherwise-locations') void useLocations.persist.rehydrate()
      if (e.key === 'weatherwise-settings') void useSettings.persist.rehydrate()
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [])

  // Listen for Play/Pause/Reset actions triggered from the floating Mini Widget.
  useEffect(() => {
    if (typeof window.api?.onFocusAction !== 'function') return undefined
    return window.api.onFocusAction((action) => {
      const f = useFocus.getState()
      if (action === 'toggle') {
        if (f.status === 'running') f.pause()
        else f.start()
      } else if (action === 'reset') {
        f.reset()
      }
    })
  }, [])

  // Keep the system tray tooltip updated with the active city and current temperature.
  useEffect(() => {
    if (!weather || typeof window.api?.updateTrayWeather !== 'function') return
    const temp = whole(convertTemp(weather.current.temperature, weather.units.temperature, units))
    window.api.updateTrayWeather(`${weather.location.name} · ${temp}°${tempSymbol(units)} ${weather.current.headline}`)
  }, [weather, units])

  const retry = (): void => setAttempt((n) => n + 1) // re-run the loader

  // The starting screen. It keeps the same key in every return below, so React never restarts it.
  const splash = splashDone ? null : (
    <Splash
      key="splash"
      ready={weather !== null}
      weather={weather}
      displayName={displayName}
      units={units}
      savedCities={savedCities}
      activeCityId={activeCityId}
      onboardingDone={onboardingDone}
      onSelectCity={setActiveCity}
      onDone={finishSplash}
      onPersonalize={personalizeFromSplash}
    />
  )

  // First load: no weather yet.
  if (!weather) {
    // A failure (or no city selected) shows the message and the Retry button cleanly inside .boot-card.
    if (!activePlace || status === 'error') {
      const displayError = !activePlace ? 'No city is selected' : errorText
      const looksOffline = /fetch|network|took too long/i.test(displayError)
      return (
        <div className="boot">
          <div className="boot-card">
            <p className="boot-title">Couldn&rsquo;t load the weather</p>
            <p className="boot-sub">{displayError}</p>
            {looksOffline && (
              <p className="boot-sub" style={{ fontSize: 12, opacity: 0.68 }}>
                Make sure the Sorami backend is running on http://127.0.0.1:8000.
              </p>
            )}
            <button onClick={retry} style={buttonStyle}>
              Try again
            </button>
          </div>
        </div>
      )
    }
    // Loading: the splash, or (if it already left, for example after a Retry) a plain spinner.
    return (
      <>
        {splash}
        {splashDone && (
          <div key="boot" className="boot">
            <div className="boot-card">
              <div className="boot-spinner" aria-hidden="true" />
              <p className="boot-sub">Loading weather&hellip;</p>
            </div>
          </div>
        )}
      </>
    )
  }

  // The buddy follows the picked day, except on Places, which shows live weather
  const buddyCondition =
    view === 'places' || selectedDayIndex === 0
      ? weather.current.condition
      : (weather.daily[selectedDayIndex] ?? weather.current).condition

  // The aurora takes the colors of the weather being shown.
  const tint = auroraTint(buddyCondition.code, buddyCondition.isDay)
  const mainStyle = {
    position: 'relative',
    '--aurora-1': tint[0],
    '--aurora-2': tint[1],
    '--aurora-3': tint[2]
  } as React.CSSProperties

  return (
    <>
      <div key="shell" className="shell">
        <Sidebar />

        <main className="shell-main" style={mainStyle}>
          <div className="shell-drag" aria-hidden="true" />
          {view === 'dashboard' && <Dashboard weather={weather} />}
          {view === 'places' && <PlacesScreen weather={weather} />}
          {view === 'globe' && <GlobeScreen weather={weather} />}
          {view === 'daily' && <DailyScreen />}
          {view === 'trips' && <TripsScreen />}
          {view === 'focus' && <FocusScreen weather={weather} />}
          {view === 'settings' && <SettingsScreen />}

          {/* The buddy appears on main weather screens. "Best time" always means the coming hours. */}
          {showBuddy && view !== 'settings' && view !== 'focus' && view !== 'trips' && view !== 'daily' && (
            <Buddy code={buddyCondition.code} isDay={buddyCondition.isDay} hours={nextHours(weather)} />
          )}

          {/* Loading and error messages */}
          {status === 'loading' && <div style={chipStyle}>Loading {placeName}&hellip;</div>}

          {status === 'error' && (
            <div style={chipStyle}>
              <span>
                Couldn&rsquo;t load {placeName}: {errorText}
              </span>
              <button onClick={retry} style={buttonStyle}>
                Retry
              </button>
            </div>
          )}
        </main>
      </div>

      {/* NEW: the first-launch questions, shown once the splash has gone. */}
      {splashDone && !onboardingDone && <Welcome />}

      {/* The starting screen fades out over the finished app. */}
      {splash}
    </>
  )
}

export default App