import { useEffect, useState } from 'react'
import { fetchPlacePhoto, type PlacePhoto } from '../api/placePhoto'

// Gives a component the photo for a city (null while loading or if none exists).
export function usePlacePhoto(city: string, countryCode?: string): PlacePhoto | null {
  const [photo, setPhoto] = useState<PlacePhoto | null>(null)

  useEffect(() => {
    let cancelled = false   // ignore answers for a place we already left
    setPhoto(null)          // clear the old photo while the new one loads
    fetchPlacePhoto(city, countryCode).then((p) => {
      if (!cancelled) setPhoto(p)
    })
    return () => {
      cancelled = true
    }
  }, [city, countryCode])

  return photo
}