import { useEffect, useState } from 'react'                 // React hooks
import { fetchWeather } from '../../api/weatherApi'         // our API client
import type { Condition } from '../../api/types'            // the weather condition shape
import type { SavedCity } from '../../state/locations'      // one saved city

// The few numbers one city card needs.
export interface CityCardData {
  temperature: number   // right now
  tempMax: number       // today's high
  tempMin: number       // today's low
  condition: Condition  // today's condition (drives the card color and icon)
}

// Answers we already have, so switching screens does not download everything again.
const cache = new Map<string, { data: CityCardData; at: number }>()

// An answer younger than this (10 minutes) counts as fresh.
const MAX_AGE_MS = 10 * 60 * 1000

// Loads the card data for a list of saved cities.
// Returns the data by city id, and whether something is still loading.
export function useCitySummaries(cities: SavedCity[]): {
  data: Record<string, CityCardData>
  loading: boolean
} {
  const [data, setData] = useState<Record<string, CityCardData>>({}) // what we have so far, by city id
  const [loading, setLoading] = useState(true)                        // true while a request is running

  useEffect(() => {
    let cancelled = false                                  // set to true if the list changes before we finish
    const now = Date.now()

    const known: Record<string, CityCardData> = {}         // cached answers (even old ones are shown at once)
    const missing: SavedCity[] = []                        // cities that need a new request
    for (const city of cities) {
      const hit = cache.get(city.id)
      if (hit) known[city.id] = hit.data                   // show the cached answer immediately
      if (!hit || now - hit.at > MAX_AGE_MS) missing.push(city) // too old or never loaded: ask again
    }

    setData(known)                                         // show what we already have
    if (missing.length === 0) {
      setLoading(false)                                    // everything was fresh: nothing to wait for
      return
    }

    setLoading(true)
    // allSettled waits for every request and does not stop if one fails.
    Promise.allSettled(
      missing.map((c) => fetchWeather(c.lat, c.lon, 'metric', c.name, c.country))
    ).then((results) => {
      if (cancelled) return                                // the list changed meanwhile: ignore this answer
      const next = { ...known }                            // start from what we already show
      results.forEach((result, i) => {
        if (result.status !== 'fulfilled') return          // this city failed: its card says "Unavailable"
        const w = result.value                             // the full weather of that city
        const card: CityCardData = {
          temperature: w.current.temperature,
          tempMax: w.daily[0]?.tempMax ?? w.current.temperature, // fall back to now if there is no daily data
          tempMin: w.daily[0]?.tempMin ?? w.current.temperature,
          condition: w.current.condition
        }
        cache.set(missing[i].id, { data: card, at: Date.now() }) // remember it for 10 minutes
        next[missing[i].id] = card
      })
      setData(next)
      setLoading(false)
    })

    return () => {
      cancelled = true                                     // cleanup: mark the old request as outdated
    }
  }, [cities])                                             // run again when a city is added or removed

  return { data, loading }
}