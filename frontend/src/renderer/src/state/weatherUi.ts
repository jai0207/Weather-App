// "create" builds a Zustand store: a small global container for app state.
import { create } from 'zustand'

// Describes what the store holds and which actions can change it.
interface WeatherUiState {
  selectedDayIndex: number                // 0 = today, 1 = tomorrow, ...
  selectDay: (index: number) => void      // an action that changes the selected day
}

// useWeatherUi is a hook: any component can call it to read or change this state.
export const useWeatherUi = create<WeatherUiState>((set) => ({
  selectedDayIndex: 0,                                    // start on today
  selectDay: (index) => set({ selectedDayIndex: index })  // "set" merges the new value into the store
}))