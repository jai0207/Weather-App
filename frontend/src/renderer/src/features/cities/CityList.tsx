import { useEffect, useState } from 'react'
import { useLocations } from '../../state/locations'  // saved cities + active city
import { fetchSummary } from '../../api/weatherApi'   // mock or real, decided by USE_MOCK
import type { CitySummary } from '../../api/types'
import { CityCard } from './CityCard'
import './cities.css'

export function CityList() {
  // Read only the pieces we need from the store, so we re-render only when they change.
  const savedCities = useLocations((s) => s.savedCities)
  const activeCityId = useLocations((s) => s.activeCityId)
  const setActiveCity = useLocations((s) => s.setActiveCity)

  const [summaries, setSummaries] = useState<CitySummary[]>([]) // data for the cards
  const [hasError, setHasError] = useState(false)                // true if the request failed

  // Reload the summaries whenever the list of saved cities changes.
  useEffect(() => {
    let cancelled = false // stops an old request from overwriting newer state
    fetchSummary(savedCities)
      .then((data) => {
        if (cancelled) return
        setSummaries(data)
        setHasError(false)
      })
      .catch(() => {
        if (!cancelled) setHasError(true)
      })
    // Cleanup runs before the next effect, or when the component disappears.
    return () => {
      cancelled = true
    }
  }, [savedCities])

  if (hasError) return <div className="city-list__message">Couldn't load cities</div>

  return (
    <div className="city-list">
      {summaries.map((s) => (
        <CityCard key={s.id} summary={s} isActive={s.id === activeCityId} onSelect={setActiveCity} />
      ))}
    </div>
  )
}
export default CityList