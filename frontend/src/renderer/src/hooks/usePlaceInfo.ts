import { useEffect, useState } from 'react' // React hooks
import { fetchPlaceInfo, peekPlaceInfo, placeInfoKey, type PlaceInfo } from '../api/placePhoto' // the data + its memory

// What the hook gives a component.
export interface PlaceInfoState {
  info: PlaceInfo | null  // the data, or null while loading or when nothing was found
  loading: boolean        // true while we are still waiting for Wikipedia
}

// Loads the card data for one place. Answers for a place we already left are ignored.
export function usePlaceInfo(city: string, countryCode: string | undefined, lat: number, lon: number): PlaceInfoState {
  const key = placeInfoKey({ city, countryCode, lat, lon })        // identifies this place

  // The last answer we received, together with the place it was for.
  const [result, setResult] = useState<{ key: string; info: PlaceInfo | null } | null>(null)

  useEffect(() => {
    let cancelled = false                                          // becomes true if the place changes before the answer arrives
    fetchPlaceInfo({ city, countryCode, lat, lon }).then((info) => {
      if (!cancelled) setResult({ key, info })                     // keep the answer only if it is still wanted
    })
    return () => {
      cancelled = true
    }
  }, [key, city, countryCode, lat, lon])

  // An answer for THIS place? Show it. We never clear old answers, so there is no flicker between places.
  if (result !== null && result.key === key) return { info: result.info, loading: false }

  // Not received yet, but already in memory (the user looked at this place before): show it at once.
  const remembered = peekPlaceInfo({ city, countryCode, lat, lon })
  if (remembered !== undefined) return { info: remembered, loading: false }

  return { info: null, loading: true }                             // really still loading
}