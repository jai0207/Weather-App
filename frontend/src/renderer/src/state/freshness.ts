// Zustand is our small state library; create() builds a store.
import { create } from 'zustand'

// What the store holds: when the shown weather arrived, and the action that records it.
interface FreshnessState {
  updatedAt: number | null                 // milliseconds since 1970 (Date.now()), or null before the first answer
  setUpdatedAt: (ms: number) => void       // called by App every time new weather arrives
}

export const useFreshness = create<FreshnessState>((set) => ({
  updatedAt: null,                                    // nothing has arrived yet
  setUpdatedAt: (updatedAt) => set({ updatedAt })     // replace the stored time
}))