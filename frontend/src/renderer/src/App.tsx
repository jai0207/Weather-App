import { useEffect, useState } from 'react'           // React hooks
import { fetchWeather } from './api/weatherApi'       // our API client
import type { WeatherResponse } from './api/types'    // contract type
import Dashboard from './features/dashboard/Dashboard' // the screen we just built

function App(): React.JSX.Element {
  // Holds the weather data; null until it arrives.
  const [weather, setWeather] = useState<WeatherResponse | null>(null)

  // Runs once at startup: fetch data, then store it (which redraws the screen).
  useEffect(() => {
    fetchWeather(23.02, 76.72).then(setWeather)
  }, [])

  // Until data arrives, show a simple loading message.
  if (!weather) return <p style={{ padding: 24 }}>Loading…</p>

  // Once data exists, hand it to the dashboard.
  return <Dashboard weather={weather} />
}

export default App