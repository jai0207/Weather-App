import { useEffect, useState } from 'react'            // React hooks
import { fetchWeather } from './api/weatherApi'        // our API client
import type { WeatherResponse } from './api/types'     // contract type
import { useLocations, type PreviewCity } from './state/locations' // saved cities, active city, preview city
import { useWeatherUi } from './state/weatherUi'       // lets us reset the selected day
import { useView } from './state/view'                 // which screen is showing
import Sidebar from './features/shell/Sidebar'         // the screen buttons
import GlobeScreen from './features/globe/GlobeScreen' // the globe screen
import Dashboard from './features/dashboard/Dashboard' // the dashboard screen
import PlacesScreen from './features/places/PlacesScreen' // the places screen
import SettingsScreen from './features/settings/SettingsScreen' // the settings screen

// The three situations a weather request can be in.
type Status = 'loading' | 'ready' | 'error'

// If the server has not answered after 10 seconds, we give up and show an error.
const REQUEST_TIMEOUT_MS = 10_000

// Wraps a promise so it fails with a clear message if it takes longer than "ms" milliseconds.
function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('The request took too long')), ms) // start the countdown
    promise.then(
      (value) => {
        clearTimeout(timer) // answered in time: stop the countdown
        resolve(value)
      },
      (error) => {
        clearTimeout(timer) // failed before the countdown ended: stop it too
        reject(error)
      }
    )
  })
}

// Style for the small floating message at the top of the screen (loading / error).
const chipStyle: React.CSSProperties = {
  position: 'absolute', top: 24, left: '50%', transform: 'translateX(-50%)', zIndex: 60, // centered, above everything
  display: 'flex', alignItems: 'center', gap: 12,                                         // text and button in one row
  padding: '8px 16px', borderRadius: 999, fontSize: 14, color: '#fff',
  background: 'rgba(10, 20, 40, 0.9)', border: '1px solid rgba(255, 255, 255, 0.18)'
}

// Style for the button inside the chips and on the full-screen error.
const buttonStyle: React.CSSProperties = {
  padding: '6px 14px', borderRadius: 999, border: 'none', cursor: 'pointer',
  background: '#ffffff', color: '#0a1428', fontWeight: 600, fontSize: 13
}

// Style for the full-screen message shown before the very first weather arrives.
const fullScreenStyle: React.CSSProperties = {
  height: '100%', display: 'flex', flexDirection: 'column',
  alignItems: 'center', justifyContent: 'center', gap: 12, background: '#000', color: '#fff'
}

function App(): React.JSX.Element {
  // Holds the weather data; null until the first answer arrives.
  const [weather, setWeather] = useState<WeatherResponse | null>(null)

  // Where the current request stands, and the reason if it failed.
  const [status, setStatus] = useState<Status>('loading')
  const [errorText, setErrorText] = useState('')

  // Pressing Retry increases this number, which makes the effect below run again.
  const [attempt, setAttempt] = useState(0)

  // Saved cities, the active saved city, and the city clicked on the globe (if any).
  const { savedCities, activeCityId, previewCity } = useLocations()

  // Only the action we need; used to jump back to "today" when the city changes.
  const selectDay = useWeatherUi((state) => state.selectDay)

  // Which screen is showing.
  const view = useView((state) => state.view)

  // The name shown in the messages ("Loading Pune…"). Clicked city wins, like in the effect.
  const placeName = previewCity?.name ?? savedCities.find((c) => c.id === activeCityId)?.name ?? ''

  useEffect(() => {
    // The full object for the active saved city (with lat/lon).
    const saved = savedCities.find((c) => c.id === activeCityId)

    // A clicked city wins; otherwise use the active saved city.
    const place: PreviewCity | null =
      previewCity ??
      (saved ? { name: saved.name, country: saved.country, lat: saved.lat, lon: saved.lon } : null)

    if (!place) {
      setStatus('error') // no city at all, for example if every saved city was removed
      setErrorText('No city is selected')
      return
    }

    setStatus('loading') // a new request is starting

    // If the user clicks another city before this request finishes, we ignore the old answer.
    let cancelled = false

    withTimeout(fetchWeather(place.lat, place.lon, 'metric', place.name, place.country), REQUEST_TIMEOUT_MS)
      .then((data) => {
        if (cancelled) return // a newer request replaced this one
        // The backend may not send a place name, so use the name we asked for.
        setWeather({
          ...data,
          location: {
            ...data.location,
            name: place.name,                                // the city we requested
            country: place.country ?? data.location.country  // our country code, or the backend's if we have none
          }
        })
        setStatus('ready')    // loading is over
        selectDay(0)          // go back to "today" so the hero text matches
      })
      .catch((error: unknown) => {
        if (cancelled) return // an outdated request failed: nobody cares
        setStatus('error')    // keep the old weather on screen and show a message
        setErrorText(error instanceof Error ? error.message : 'Something went wrong')
      })

    // Cleanup: runs before the next effect, marking this request as outdated.
    return () => {
      cancelled = true
    }
  }, [activeCityId, savedCities, previewCity, selectDay, attempt]) // re-run when the shown city changes or Retry is pressed

  // Retry button: bumping "attempt" re-runs the effect above.
  const retry = (): void => setAttempt((n) => n + 1)

  // FIRST LOAD: no weather yet, so show a full-screen message instead of the app.
  if (!weather) {
    return (
      <div style={fullScreenStyle}>
        {status === 'error' ? (
          <>
            <p style={{ fontSize: 18 }}>Couldn&rsquo;t load the weather</p>
            <p style={{ fontSize: 13, opacity: 0.7 }}>{errorText}</p>
            <button onClick={retry} style={buttonStyle}>
              Try again
            </button>
          </>
        ) : (
          <p>Loading weather&hellip;</p>
        )}
      </div>
    )
  }

  // NORMAL: sidebar on the left, the chosen screen on the right. Only the visible screen is built.
  return (
    <div className="shell">
      <Sidebar />

      <main className="shell-main">
        {view === 'dashboard' && <Dashboard weather={weather} />}
        {view === 'places' && <PlacesScreen weather={weather} />}
        {view === 'globe' && <GlobeScreen weather={weather} />}
        {view === 'settings' && <SettingsScreen />}

        {/* Messages float on top while a new city loads or when a request fails. */}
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
  )
}

export default App