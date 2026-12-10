import { create } from 'zustand'                       // builds the store
import { persist } from 'zustand/middleware'           // saves it to local storage

// One planned trip.
export interface Trip {
  id: string          // unique id
  name: string        // destination city
  country: string     // country code like "JP" (may be empty)
  lat: number         // latitude of the destination
  lon: number         // longitude of the destination
  start: string       // first day, "YYYY-MM-DD"
  end: string         // last day, "YYYY-MM-DD"
  packed: string[]    // ids of the pack list items the user has ticked
}

interface TripsState {
  trips: Trip[]                                                    // all trips
  addTrip: (trip: Omit<Trip, 'id' | 'packed'>) => void             // save a new trip
  removeTrip: (id: string) => void                                 // delete a trip
  togglePacked: (tripId: string, itemId: string) => void           // tick or untick a pack list item
}

export const useTrips = create<TripsState>()(
  persist(
    (set) => ({
      trips: [],                                                   // no trips at the start

      // Add a trip with a unique id and an empty tick list.
      addTrip: (trip) =>
        set((s) => ({
          trips: [...s.trips, { ...trip, id: `${trip.name}-${trip.start}-${Date.now()}`, packed: [] }]
        })),

      // Remove the trip with this id.
      removeTrip: (id) => set((s) => ({ trips: s.trips.filter((t) => t.id !== id) })),

      // Add the item to the ticked list, or remove it if it was already ticked.
      togglePacked: (tripId, itemId) =>
        set((s) => ({
          trips: s.trips.map((t) =>
            t.id !== tripId
              ? t
              : {
                  ...t,
                  packed: t.packed.includes(itemId)
                    ? t.packed.filter((p) => p !== itemId)
                    : [...t.packed, itemId]
                }
          )
        }))
    }),
    { name: 'weatherwise-trips', version: 1 }                       // key in local storage
  )
)