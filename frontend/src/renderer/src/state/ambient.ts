import { create } from 'zustand' // small state library

// Is ambient mode open, and is the auto-tour running? Not saved: the app always starts in normal mode.
interface AmbientState {
  on: boolean                        // true while ambient mode is showing
  touring: boolean                   // true while the globe visits places by itself
  setOn: (on: boolean) => void       // open or close it (always stops the tour)
  setTouring: (touring: boolean) => void // start or stop the tour
}

export const useAmbient = create<AmbientState>((set) => ({
  on: false,                                       // starts closed
  touring: false,                                  // no tour at the start
  setOn: (on) => set({ on, touring: false }),      // opening or closing always resets the tour
  setTouring: (touring) => set({ touring })        // replace the value
}))