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

// A city that was only clicked on the globe (not saved).
export interface PreviewCity {
  name: string
  country?: string
  lat: number
  lon: number
}

// Everything the store holds, plus the actions that change it.
interface LocationsState {
  savedCities: SavedCity[]                          // cities shown as pins and cards
  activeCityId: string                              // which saved city is selected
  previewCity: PreviewCity | null                   // the clicked-but-unsaved city, or null
  setActiveCity: (id: string) => void               // select a saved city (also clears the preview)
  setPreviewCity: (city: PreviewCity | null) => void // set or clear the previewed city
  addCity: (city: SavedCity) => void                // save a new city
  removeCity: (id: string) => void                  // delete a saved city
}

// Starting data for the very first launch. Ashta matches the mock data.
const DEFAULT_CITIES: SavedCity[] = [
  { id: 'ashta', name: 'Ashta', country: 'IN', lat: 23.02, lon: 76.72 },
  { id: 'bhopal', name: 'Bhopal', country: 'IN', lat: 23.26, lon: 77.41 },
  { id: 'indore', name: 'Indore', country: 'IN', lat: 22.72, lon: 75.86 }
]

// Note the extra "()" after create<LocationsState>: that is how Zustand wants middleware used with TypeScript.
export const useLocations = create<LocationsState>()(
  persist(
    (set) => ({
      savedCities: DEFAULT_CITIES,
      activeCityId: 'ashta',
      previewCity: null, // nothing previewed at the start

      // Choosing a saved city also clears the preview, so the saved city wins.
      setActiveCity: (id) => set({ activeCityId: id, previewCity: null }),

      // Set or clear the previewed city.
      setPreviewCity: (city) => set({ previewCity: city }),

      // Add a city only if its id isn't already saved (avoids duplicates).
      addCity: (city) =>
        set((s) =>
          s.savedCities.some((c) => c.id === city.id)
            ? s
            : { savedCities: [...s.savedCities, city] }
        ),

      // Remove the city; if it was active, fall back to the first one left.
      removeCity: (id) =>
        set((s) => {
          const left = s.savedCities.filter((c) => c.id !== id)
          return {
            savedCities: left,
            activeCityId: s.activeCityId === id ? (left[0]?.id ?? '') : s.activeCityId
          }
        })
    }),
    {
      name: 'weatherwise-locations', // the key the data is saved under in local storage
      version: 1,                    // bump this number if the saved shape ever changes
      // Save ONLY these two fields. The preview is temporary and must start empty every launch.
      partialize: (state) => ({
        savedCities: state.savedCities,
        activeCityId: state.activeCityId
      })
    }
  )
)