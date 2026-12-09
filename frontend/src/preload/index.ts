import { contextBridge, ipcRenderer } from 'electron'       // ipcRenderer talks to the main process
import { electronAPI } from '@electron-toolkit/preload'

// Custom APIs for renderer: the desktop settings (tray, start with Windows) and the mini widget
const api = {
  getAppSettings: () => ipcRenderer.invoke('app:get-settings'),                        // current values
  setCloseToTray: (value: boolean) => ipcRenderer.invoke('app:set-close-to-tray', value), // hide to tray on ✕
  setOpenAtLogin: (value: boolean) => ipcRenderer.invoke('app:set-open-at-login', value), // start with Windows
  openWidget: () => ipcRenderer.invoke('widget:open'),                                 // open the mini widget
  closeWidget: () => ipcRenderer.invoke('widget:close'),                               // close the mini widget
  showMainWindow: () => ipcRenderer.invoke('app:show-main')                            // bring the full app forward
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