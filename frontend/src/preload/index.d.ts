import { ElectronAPI } from '@electron-toolkit/preload'

declare global {
  // What the main process reports about the desktop settings.
  interface AppSettings {
    closeToTray: boolean     // ✕ hides to the tray
    openAtLogin: boolean     // starts with Windows
    loginSupported: boolean  // false while running with npm run dev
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
    }
  }
}