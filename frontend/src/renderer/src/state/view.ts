// Zustand is our small state library; create() builds a store.
import { create } from 'zustand'

// The screens of the app. Adding a new screen later means adding its name here.
export type View = 'dashboard' | 'places' | 'globe' | 'daily' | 'trips' | 'focus' | 'settings'

// What the store holds: the current screen and the action that changes it.
interface ViewState {
  view: View                     // which screen is showing
  setView: (view: View) => void  // switch to another screen
}

export const useView = create<ViewState>((set) => ({
  view: 'dashboard',                 // the app opens on the dashboard
  setView: (view) => set({ view })   // replace the current screen
}))