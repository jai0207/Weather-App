// Zustand is our small state library; create() builds a store.
import { create } from 'zustand'
// persist is Zustand's built-in "save to disk and load again" helper.
import { persist } from 'zustand/middleware'

// One saved city. id is unique, name is shown on the card,
// lat/lon are what we send to the backend.
export interface SavedCity {
  id: string
  name: string
  country?: string // country code like "CN"; optional so older entries still work
  lat: number
  lon: number
}

// A city that was clicked or visited (used for globe preview and Fog of War night lights).
export interface PreviewCity {
  name: string
  country?: string
  lat: number
  lon: number
}

// Same coordinates rounded for deduplicating Fog of War discoveries.
function placeKey(lat: number, lon: number): string {
  return `${Math.round(lat * 20)},${Math.round(lon * 20)}`
}

// Everything the store holds, plus the actions that change it.
interface LocationsState {
  savedCities: SavedCity[]                          // cities shown as pins and cards
  activeCityId: string                              // which saved city is selected
  previewCity: PreviewCity | null                   // the clicked-but-unsaved city, or null
  visitedCities: PreviewCity[]                      // earned Fog-of-War night lights
  setActiveCity: (id: string) => void               // select a saved city (also clears the preview)
  setPreviewCity: (city: PreviewCity | null) => void // set or clear the previewed city
  addCity: (city: SavedCity) => void                // save a new city
  removeCity: (id: string) => void                  // delete a saved city
  markVisited: (city: PreviewCity) => void          // light up a place on Fog of War Earth
}

// Starting data for the very first launch. Ashta matches the mock data.
const DEFAULT_CITIES: SavedCity[] = [
  { id: 'ashta', name: 'Ashta', country: 'IN', lat: 23.02, lon: 76.72 },
  { id: 'bhopal', name: 'Bhopal', country: 'IN', lat: 23.26, lon: 77.41 },
  { id: 'indore', name: 'Indore', country: 'IN', lat: 22.72, lon: 75.86 }
]

function withVisited(list: PreviewCity[], city: PreviewCity): PreviewCity[] {
  const key = placeKey(city.lat, city.lon)
  return list.some((c) => placeKey(c.lat, c.lon) === key) ? list : [...list, city]
}

// Note the extra "()" after create<LocationsState>: that is how Zustand wants middleware used with TypeScript.
export const useLocations = create<LocationsState>()(
  persist(
    (set) => ({
      savedCities: DEFAULT_CITIES,
      activeCityId: 'ashta',
      previewCity: null, // nothing previewed at the start
      visitedCities: [], // cities discovered on the globe

      // Choosing a saved city also lights it up and clears the preview.
      setActiveCity: (id) =>
        set((s) => {
          const found = s.savedCities.find((c) => c.id === id)
          return {
            activeCityId: id,
            previewCity: null,
            visitedCities: found
              ? withVisited(s.visitedCities, {
                  name: found.name,
                  country: found.country,
                  lat: found.lat,
                  lon: found.lon
                })
              : s.visitedCities
          }
        }),

      // Set or clear the previewed city, recording discoveries on Fog of War Earth.
      setPreviewCity: (city) =>
        set((s) => ({
          previewCity: city,
          visitedCities: city ? withVisited(s.visitedCities, city) : s.visitedCities
        })),

      // Add a city only if its id isn't already saved (avoids duplicates).
      addCity: (city) =>
        set((s) => ({
          savedCities: s.savedCities.some((c) => c.id === city.id) ? s.savedCities : [...s.savedCities, city],
          visitedCities: withVisited(s.visitedCities, {
            name: city.name,
            country: city.country,
            lat: city.lat,
            lon: city.lon
          })
        })),

      // Remove the city; if it was active, fall back to the first one left.
      removeCity: (id) =>
        set((s) => {
          const left = s.savedCities.filter((c) => c.id !== id)
          return {
            savedCities: left,
            activeCityId: s.activeCityId === id ? (left[0]?.id ?? '') : s.activeCityId
          }
        }),

      // Mark a place as visited directly (used during Ambient globe exploration).
      markVisited: (city) => set((s) => ({ visitedCities: withVisited(s.visitedCities, city) }))
    }),
    {
      name: 'weatherwise-locations', // the key the data is saved under in local storage
      version: 1,                    // bump this number if the saved shape ever changes
      // Save cities, active selection, and Fog of War discoveries.
      partialize: (state) => ({
        savedCities: state.savedCities,
        activeCityId: state.activeCityId,
        visitedCities: state.visitedCities
      })
    }
  )
)