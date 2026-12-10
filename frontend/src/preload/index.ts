import { contextBridge, ipcRenderer } from 'electron'       // ipcRenderer talks to the main process
import { electronAPI } from '@electron-toolkit/preload'

// What the focus timer reports (same shape as FocusLive in index.d.ts).
interface FocusLive {
  phase: 'work' | 'break'
  status: 'idle' | 'running' | 'paused'
  endAt: number | null
  remainingMs: number
}

// Custom APIs for renderer: the desktop settings, the mini widget and the focus timer sync
const api = {
  getAppSettings: () => ipcRenderer.invoke('app:get-settings'),                        // current values
  setCloseToTray: (value: boolean) => ipcRenderer.invoke('app:set-close-to-tray', value), // hide to tray on ✕
  setOpenAtLogin: (value: boolean) => ipcRenderer.invoke('app:set-open-at-login', value), // start with Windows
  openWidget: () => ipcRenderer.invoke('widget:open'),                                 // open the mini widget
  closeWidget: () => ipcRenderer.invoke('widget:close'),                               // close the mini widget
  showMainWindow: () => ipcRenderer.invoke('app:show-main'),                           // bring the full app forward
  updateFocus: (live: FocusLive) => ipcRenderer.send('focus:update', live),            // main window reports the timer
  getFocus: () => ipcRenderer.invoke('focus:get'),                                     // widget asks for the timer
  sendFocusAction: (action: 'toggle' | 'reset') => ipcRenderer.send('focus:action', action), // widget controls focus
  updateTrayWeather: (summary: string) => ipcRenderer.send('weather:summary', summary), // live temp for tray tooltip
  // The widget listens for timer changes; the returned function removes the listener.
  onFocus: (callback: (live: FocusLive) => void) => {
    const handler = (_event: unknown, live: FocusLive): void => callback(live)
    ipcRenderer.on('focus:live', handler)
    return () => ipcRenderer.removeListener('focus:live', handler)
  },
  // The main window listens for widget focus actions (toggle/reset).
  onFocusAction: (callback: (action: 'toggle' | 'reset') => void) => {
    const handler = (_event: unknown, action: 'toggle' | 'reset'): void => callback(action)
    ipcRenderer.on('focus:action', handler)
    return () => ipcRenderer.removeListener('focus:action', handler)
  }
}

// Use `contextBridge` APIs to expose Electron APIs to
// renderer only if context isolation is enabled, otherwise
// just add to the DOM global.
if (process.contextIsolated) {
  try {
    contextBridge.exposeInMainWorld('electron', electronAPI)
    contextBridge.exposeInMainWorld('api', api)
  } catch (error) {
    console.error(error)
  }
} else {
  // @ts-ignore (define in dts)
  window.electron = electronAPI
  // @ts-ignore (define in dts)
  window.api = api
}