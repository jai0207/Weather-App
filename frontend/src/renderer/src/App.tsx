

import { useEffect, useState } from 'react'            // React hooks
import { fetchWeather } from './api/weatherApi'        // our API client
import type { WeatherResponse } from './api/types'     // contract type
import { useLocations, type PreviewCity } from './state/locations' // saved cities, active city, preview city
import { useWeatherUi } from './state/weatherUi'       // lets us reset the selected day
import GlobeScreen from './features/globe/GlobeScreen' // globe + glass panels

function App(): React.JSX.Element {
  // Holds the weather data; null until it arrives.
  const [weather, setWeather] = useState<WeatherResponse | null>(null)

  // Saved cities, the active saved city, and the city clicked on the globe (if any).
  const { savedCities, activeCityId, previewCity } = useLocations()

  // Only the action we need; used to jump back to "today" when the city changes.
  const selectDay = useWeatherUi((state) => state.selectDay)

  useEffect(() => {
    // The full object for the active saved city (with lat/lon).
    const saved = savedCities.find((c) => c.id === activeCityId)

    // A clicked city wins; otherwise use the active saved city (now with its country).
    const place: PreviewCity | null =
      previewCity ??
      (saved ? { name: saved.name, country: saved.country, lat: saved.lat, lon: saved.lon } : null)
    if (!place) return // nothing to load

    // If the user clicks another city before this request finishes, we ignore the old answer.
    let cancelled = false

    fetchWeather(place.lat, place.lon, 'metric', place.name, place.country).then((data) => {
      if (cancelled) return // a newer request replaced this one
      setWeather(data)      // show the new city's weather
      selectDay(0)          // go back to "today" so the hero text matches
    })

    // Cleanup: runs before the next effect, marking this request as outdated.
    return () => {
      cancelled = true
    }
  }, [activeCityId, savedCities, previewCity, selectDay]) // re-run whenever the shown city changes

  // Until data arrives, show a simple loading message.
  if (!weather) return <p style={{ padding: 24 }}>Loading…</p>

  return <GlobeScreen weather={weather} />
}

export default App