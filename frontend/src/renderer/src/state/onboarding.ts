import { create } from 'zustand'                           // builds the store
import { persist } from 'zustand/middleware'               // saves it to local storage

// People who already use the app have saved data, so they never see the welcome screen.
function hasExistingData(): boolean {
  try {
    return (
      localStorage.getItem('weatherwise-locations') !== null ||
      localStorage.getItem('weatherwise-settings') !== null
    )
  } catch {
    return false                                           // storage not available: treat as a new user
  }
}

interface OnboardingState {
  done: boolean                                            // true once the welcome screen was finished or skipped
  finish: () => void                                       // mark it as done
  replay: () => void                                       // show it again on the next render
}

export const useOnboarding = create<OnboardingState>()(
  persist(
    (set) => ({
      done: hasExistingData(),                             // new users start with false
      finish: () => set({ done: true }),
      replay: () => set({ done: false })
    }),
    { name: 'weatherwise-onboarding', version: 1, partialize: (s) => ({ done: s.done }) }
  )
)

// A new user who quits half way must see the welcome screen again, so write the "not done" state right away.
if (!useOnboarding.getState().done) useOnboarding.setState({ done: false })