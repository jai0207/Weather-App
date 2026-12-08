import { create } from 'zustand'                 // our small state library
import { persist } from 'zustand/middleware'     // saves the state in the browser storage

// The three looks of the sidebar.
export type SidebarMode = 'open' | 'rail' | 'hidden'

interface SidebarState {
  mode: SidebarMode                // how the sidebar looks right now
  lastVisible: 'open' | 'rail'     // what to come back to after hiding it
  toggleWidth: () => void          // open <-> rail (the « / » button)
  toggleHidden: () => void         // hidden <-> last visible look (Ctrl+B)
  show: () => void                 // bring it back from hidden
}

export const useSidebar = create<SidebarState>()(
  persist(
    (set, get) => ({
      mode: 'rail',                // starts like today: the narrow icon strip
      lastVisible: 'rail',

      // Switch between the wide and the narrow sidebar and remember the choice.
      toggleWidth: () => {
        const next = get().mode === 'open' ? 'rail' : 'open'
        set({ mode: next, lastVisible: next })
      },

      // Hide it, or bring it back the way it was.
      toggleHidden: () => {
        const { mode, lastVisible } = get()
        if (mode === 'hidden') set({ mode: lastVisible })
        else set({ mode: 'hidden', lastVisible: mode })
      },

      show: () => set({ mode: get().lastVisible })
    }),
    { name: 'sidebar' }              // the key used in the browser storage, so the choice survives a restart
  )
)