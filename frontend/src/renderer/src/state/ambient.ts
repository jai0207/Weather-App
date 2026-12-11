import { create } from 'zustand' // small state library

// Ambient mode state: free roam, random world tour, or live 6 AM Dawn Chaser.
interface AmbientState {
  on: boolean                            // true while ambient mode is showing
  touring: boolean                       // true while the globe tours world cities
  dawn: boolean                          // true while chasing the live sunrise line
  setOn: (on: boolean) => void           // open or close ambient mode (stops automated modes)
  setTouring: (touring: boolean) => void // start or stop the random tour
  setDawn: (dawn: boolean) => void       // start or stop Dawn Chaser
}

export const useAmbient = create<AmbientState>((set) => ({
  on: false,
  touring: false,
  dawn: false,
  setOn: (on) => set({ on, touring: false, dawn: false }),
  setTouring: (touring) => set({ touring, dawn: false }),
  setDawn: (dawn) => set({ dawn, touring: false })
}))