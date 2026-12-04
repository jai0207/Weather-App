// Zustand is our small state library; create() builds a store.
import { create } from 'zustand'

// One saved city. id is unique, name is shown on the card,
// lat/lon are what we send to the backend later.
export interface SavedCity {
  id: string
  name: string
  lat: number
  lon: number
}

// Everything the store holds, plus the actions that change it.
interface LocationsState {
  savedCities: SavedCity[]        // cities shown as cards on the right
  activeCityId: string            // which city the dashboard is showing
  setActiveCity: (id: string) => void // switch the dashboard city
  addCity: (city: SavedCity) => void  // used later by the "+" button
  removeCity: (id: string) => void    // used later to delete a card
}

// Starting data. Ashta matches the mock data you already have.
const DEFAULT_CITIES: SavedCity[] = [
  { id: 'ashta', name: 'Ashta', lat: 23.02, lon: 76.72 },
  { id: 'bhopal', name: 'Bhopal', lat: 23.26, lon: 77.41 },
  { id: 'indore', name: 'Indore', lat: 22.72, lon: 75.86 }
]

export const useLocations = create<LocationsState>((set) => ({
  savedCities: DEFAULT_CITIES,
  activeCityId: 'ashta',

  // Replace only the active id; everything else stays the same.
  setActiveCity: (id) => set({ activeCityId: id }),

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
}))