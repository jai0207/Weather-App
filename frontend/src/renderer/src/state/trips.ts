import { create } from 'zustand'                       // builds the store
import { persist } from 'zustand/middleware'           // saves it to local storage

const MAX_NOTES = 1000                                 // longest note in characters
const MAX_ITEM = 60                                    // longest custom item in characters
const MAX_ITEMS = 30                                   // most custom items per trip

// One pack item the user added by hand.
export interface ExtraItem {
  id: string          // unique id, used for the tick box
  label: string       // text shown to the user
}

// One planned trip.
export interface Trip {
  id: string               // unique id
  name: string             // destination city
  country: string          // country code like "JP" (may be empty)
  lat: number              // latitude of the destination
  lon: number              // longitude of the destination
  start: string            // first day, "YYYY-MM-DD"
  end: string              // last day, "YYYY-MM-DD"
  packed: string[]         // ids of the pack list items the user has ticked (generated and custom)
  notes: string            // free text about the trip
  extraItems: ExtraItem[]  // pack items the user added
}

interface TripsState {
  trips: Trip[]                                                                     // all trips
  addTrip: (trip: Omit<Trip, 'id' | 'packed' | 'notes' | 'extraItems'>) => void     // save a new trip
  removeTrip: (id: string) => void                                                  // delete a trip
  togglePacked: (tripId: string, itemId: string) => void                            // tick or untick an item
  setNotes: (tripId: string, notes: string) => void                                 // save the note
  addExtraItem: (tripId: string, label: string) => void                             // add a custom item
  removeExtraItem: (tripId: string, itemId: string) => void                         // delete a custom item
}

// Applies a change to one trip and leaves the others alone.
function updateTrip(trips: Trip[], id: string, change: (t: Trip) => Trip): Trip[] {
  return trips.map((t) => (t.id === id ? change(t) : t))
}

export const useTrips = create<TripsState>()(
  persist(
    (set) => ({
      trips: [],                                                   // no trips at the start

      // Add a trip with a unique id, an empty tick list, no note and no custom items.
      addTrip: (trip) =>
        set((s) => ({
          trips: [
            ...s.trips,
            { ...trip, id: `${trip.name}-${trip.start}-${Date.now()}`, packed: [], notes: '', extraItems: [] }
          ]
        })),

      // Remove the trip with this id.
      removeTrip: (id) => set((s) => ({ trips: s.trips.filter((t) => t.id !== id) })),

      // Add the item to the ticked list, or remove it if it was already ticked.
      togglePacked: (tripId, itemId) =>
        set((s) => ({
          trips: updateTrip(s.trips, tripId, (t) => ({
            ...t,
            packed: t.packed.includes(itemId) ? t.packed.filter((p) => p !== itemId) : [...t.packed, itemId]
          }))
        })),

      // Save the note (cut to the maximum length).
      setNotes: (tripId, notes) =>
        set((s) => ({
          trips: updateTrip(s.trips, tripId, (t) => ({ ...t, notes: notes.slice(0, MAX_NOTES) }))
        })),

      // Add a custom item. Empty text, a full list and repeats are ignored.
      addExtraItem: (tripId, label) =>
        set((s) => {
          const text = label.trim().slice(0, MAX_ITEM)             // clean the text
          if (!text) return s                                      // nothing to add
          return {
            trips: updateTrip(s.trips, tripId, (t) => {
              if (t.extraItems.length >= MAX_ITEMS) return t       // list is full
              if (t.extraItems.some((i) => i.label.toLowerCase() === text.toLowerCase())) return t // already there
              const id = `x-${Date.now()}-${Math.random().toString(36).slice(2, 7)}` // unique id
              return { ...t, extraItems: [...t.extraItems, { id, label: text }] }
            })
          }
        }),

      // Delete a custom item and its tick.
      removeExtraItem: (tripId, itemId) =>
        set((s) => ({
          trips: updateTrip(s.trips, tripId, (t) => ({
            ...t,
            extraItems: t.extraItems.filter((i) => i.id !== itemId),
            packed: t.packed.filter((p) => p !== itemId)
          }))
        }))
    }),
    {
      name: 'weatherwise-trips',                                   // key in local storage
      version: 2,                                                  // 2 = trips have notes and extraItems
      // Trips saved before version 2 get empty notes and no custom items.
      migrate: (persisted) => {
        const old = persisted as { trips?: Partial<Trip>[] }
        const trips = (old.trips ?? []).map((t) => ({
          ...t,
          packed: t.packed ?? [],
          notes: t.notes ?? '',
          extraItems: t.extraItems ?? []
        }))
        return { ...old, trips } as unknown as TripsState
      }
    }
  )
)
