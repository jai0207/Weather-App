import { useEffect, useState } from 'react'           // React hooks
import { fetchWeather } from './api/weatherApi'       // our API client
import type { WeatherResponse } from './api/types'    // contract type
//import Dashboard from './features/dashboard/Dashboard' // the screen we just built
import { useLocations } from './state/locations'      // saved cities + which one is active
import { useWeatherUi } from './state/weatherUi'      // lets us reset the selected day
import EarthGlobe from './features/globe/EarthGlobe'  // the 3D Earth

function App(): React.JSX.Element {
  // Holds the weather data; null until it arrives.
  const [weather, setWeather] = useState<WeatherResponse | null>(null)  // The saved cities and the id of the one the user clicked.
  const { savedCities, activeCityId } = useLocations()

  // Only the action we need; used to jump back to "today" when the city changes.
  const selectDay = useWeatherUi((state) => state.selectDay)
  
  


    useEffect(() => {
    // Find the full city object (with lat/lon) for the active id.
    const city = savedCities.find((c) => c.id === activeCityId)
    if (!city) return // nothing to load if the id isn't in the list

    // If the user clicks another city before this request finishes, we ignore the old answer.
    let cancelled = false

    fetchWeather(city.lat, city.lon).then((data) => {
      if (cancelled) return // a newer request replaced this one
      setWeather(data)      // show the new city's weather
      selectDay(0)          // go back to "today" so the hero text matches
    })

    // Cleanup: runs before the next effect, marking this request as outdated.
    return () => {
      cancelled = true
    }
  }, [activeCityId, savedCities, selectDay]) // re-run whenever the active city changes

  // Until data arrives, show a simple loading message.
  if (!weather) return <p style={{ padding: 24 }}>Loading…</p>

  // Once data exists, hand it to the dashboard.
  // TEMPORARY: show the globe so we can check it works. We'll add a proper switch later.
  return (
    <div style={{ height: '100%' }}>
      <EarthGlobe />
    </div>
  )
}

export default App