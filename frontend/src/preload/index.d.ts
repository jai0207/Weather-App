import { ElectronAPI } from '@electron-toolkit/preload'

declare global {
  // What the main process reports about the desktop settings.
  interface AppSettings {
    closeToTray: boolean     // ✕ hides to the tray
    openAtLogin: boolean     // starts with Windows
    loginSupported: boolean  // false while running with npm run dev
  }

  // The focus timer state shared with the tray and the widget.
  interface FocusLive {
    phase: 'work' | 'break'                    // focus session or break
    status: 'idle' | 'running' | 'paused'      // what the timer is doing
    endAt: number | null                       // clock time when it ends (running only)
    remainingMs: number                        // time left (idle or paused)
  }

  interface Window {
    electron: ElectronAPI
    api: {
      getAppSettings: () => Promise<AppSettings>
      setCloseToTray: (value: boolean) => Promise<void>
      setOpenAtLogin: (value: boolean) => Promise<boolean>
      openWidget: () => Promise<void>      // open the mini widget
      closeWidget: () => Promise<void>     // close the mini widget
      showMainWindow: () => Promise<void>  // bring the full app forward
      updateFocus: (live: FocusLive) => void                                    // report the timer to the main process
      getFocus: () => Promise<FocusLive>                                        // read the current timer
      sendFocusAction: (action: 'toggle' | 'reset') => void                     // widget sends play/pause/reset
      updateTrayWeather: (summary: string) => void                              // update tray hover tooltip
      onFocus: (callback: (live: FocusLive) => void) => () => void              // listen for changes; returns "stop listening"
      onFocusAction: (callback: (action: 'toggle' | 'reset') => void) => () => void // main listens for widget timer clicks
    }
  }
}