// Zustand is our small state library; create() builds a store.
import { create } from 'zustand'
// persist is Zustand's built-in "save to disk and load again" helper.
import { persist } from 'zustand/middleware'

// The two unit systems the backend understands.
export type Units = 'metric' | 'imperial'

// Everything the settings store holds, plus the actions that change it.
interface SettingsState {
  units: Units                              // "metric" = °C and km/h, "imperial" = °F and mph
  displayName: string                       // shown as "Welcome, Name" on the dashboard; empty = not set
  setUnits: (units: Units) => void          // switch between °C and °F
  setDisplayName: (name: string) => void    // change the name
}

// Note the extra "()" after create<SettingsState>: that is how Zustand wants middleware used with TypeScript.
export const useSettings = create<SettingsState>()(
  persist(
    (set) => ({
      units: 'metric',                      // the first launch starts in °C
      displayName: '',                      // and with no name
      setUnits: (units) => set({ units }),
      setDisplayName: (displayName) => set({ displayName })
    }),
    {
      name: 'weatherwise-settings',         // the key the data is saved under in local storage
      version: 1                            // bump this number if the saved shape ever changes
    }
  )
)