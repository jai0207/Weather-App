import { create } from 'zustand'                           // small state library

// A place the plane flies from or to.
export interface FlightPlace {
  name: string                                             // city name
  country?: string                                         // country code, may be missing
  lat: number                                              // latitude
  lon: number                                              // longitude
}

interface FlightState {
  from: FlightPlace | null                                 // where the plane takes off
  to: FlightPlace | null                                   // where it lands
  pending: boolean                                         // true = the globe should play the flight now
  start: (from: FlightPlace, to: FlightPlace) => void      // set a new flight and play it
  replay: () => void                                       // play the same flight again
  markPlayed: () => void                                   // the globe calls this when the flight begins
}

// Not saved: a flight never replays by itself after a restart.
export const useFlight = create<FlightState>((set, get) => ({
  from: null,                                              // no flight yet
  to: null,
  pending: false,
  start: (from, to) => set({ from, to, pending: true }),   // remember the route and ask for playback
  replay: () => {
    if (get().to) set({ pending: true })                   // only if there is a flight to replay
  },
  markPlayed: () => set({ pending: false })                // playback has started
}))