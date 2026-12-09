import { create } from 'zustand'                       // builds the store
import { persist } from 'zustand/middleware'           // saves it to local storage

export type Units = 'metric' | 'imperial'              // the two unit systems

interface SettingsState {
  units: Units                                         // °C/km/h or °F/mph
  displayName: string                                  // name for the dashboard greeting
  showBuddy: boolean                                   // is the buddy visible?
  buddyVoiceEnabled: boolean                           // may the buddy speak?
  setUnits: (units: Units) => void                     // change units
  setDisplayName: (name: string) => void               // change name
  setShowBuddy: (show: boolean) => void                // show or hide the buddy
  setBuddyVoiceEnabled: (enabled: boolean) => void     // voice on or off
}

export const useSettings = create<SettingsState>()(
  persist(
    (set) => ({
      units: 'metric',                                 // default units
      displayName: '',                                 // no name yet
      showBuddy: true,                                 // buddy starts visible
      buddyVoiceEnabled: false,                        // voice starts off
      setUnits: (units) => set({ units }),
      setDisplayName: (displayName) => set({ displayName }),
      setShowBuddy: (showBuddy) => set({ showBuddy }),
      setBuddyVoiceEnabled: (buddyVoiceEnabled) => set({ buddyVoiceEnabled })
    }),
    { name: 'weatherwise-settings', version: 1 }       // same key, so your saved settings stay
  )
)