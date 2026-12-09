import { create } from 'zustand' // small state library

// Is ambient mode open? Not saved: the app always starts in normal mode.
interface AmbientState {
  on: boolean                  // true while ambient mode is showing
  setOn: (on: boolean) => void // open or close it
}

export const useAmbient = create<AmbientState>((set) => ({
  on: false,                   // starts closed
  setOn: (on) => set({ on })   // replace the value
}))