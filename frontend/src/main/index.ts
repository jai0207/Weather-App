import { app, shell, BrowserWindow, ipcMain, Menu, Tray, nativeImage } from 'electron' // Electron parts we use
import { join } from 'path'                                  // builds file paths
import { readFileSync, writeFileSync } from 'fs'             // saves our small settings file
import { electronApp, optimizer, is } from '@electron-toolkit/utils' // template helpers
import icon from '../../resources/icon.png?asset'            // the app icon (also used for the tray)

// The settings the main process must know even before the page has loaded.
interface SavedSettings {
  closeToTray: boolean  // true: the window's ✕ hides the app instead of quitting
  noticeShown: boolean  // true: we already told the user "still running in the tray"
}

let settings: SavedSettings = { closeToTray: true, noticeShown: false } // used until the file is read
let mainWindow: BrowserWindow | null = null                  // the one app window
let tray: Tray | null = null                                 // the icon near the clock
let quitting = false                                         // true once the app is really closing
let startHidden = process.argv.includes('--hidden')          // Windows startup launches us with this flag

const settingsPath = (): string => join(app.getPath('userData'), 'app-settings.json') // where we save

// Reads the saved settings; a missing or broken file simply keeps the defaults.
function loadSettings(): void {
  try {
    const raw = JSON.parse(readFileSync(settingsPath(), 'utf8'))
    settings = { closeToTray: raw.closeToTray !== false, noticeShown: raw.noticeShown === true }
  } catch {
    // first launch: nothing saved yet
  }
}

// Writes the settings to disk; a failure only means they are forgotten after a restart.
function saveSettings(): void {
  try {
    writeFileSync(settingsPath(), JSON.stringify(settings))
  } catch (error) {
    console.error('Could not save settings', error)
  }
}

// Brings the window back from the tray or from behind other windows.
function showWindow(): void {
  if (!mainWindow) {
    createWindow()                                           // it was closed completely: build it again
    return
  }
  if (mainWindow.isMinimized()) mainWindow.restore()         // un-minimize
  mainWindow.show()                                          // un-hide
  mainWindow.focus()                                         // bring to the front
}

// Creates the tray icon with its small menu.
function createTray(): void {
  const image = nativeImage.createFromPath(icon).resize({ width: 16, height: 16 }) // tray icons are tiny
  tray = new Tray(image)
  tray.setToolTip('WeatherWise')                             // text shown on hover
  tray.setContextMenu(
    Menu.buildFromTemplate([
      { label: 'Show WeatherWise', click: showWindow },      // open the window
      { type: 'separator' },
      { label: 'Quit', click: () => app.quit() }             // really close the app
    ])
  )
  tray.on('click', showWindow)                               // a single click also opens it
}

function createWindow(): void {
  // Create the browser window.
  mainWindow = new BrowserWindow({
    width: 1200,      // comfortable default width
    height: 800,      // tall enough for the cards, curve and weekday row
    minWidth: 900,    // stops the window being shrunk until the layout breaks
    minHeight: 650,   // same, for height
    show: false,
    autoHideMenuBar: true,
    ...(process.platform === 'linux' ? { icon } : {}),
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      sandbox: false
    }
  })

  mainWindow.on('ready-to-show', () => {
    if (!startHidden) mainWindow?.show()                     // started by Windows? stay quietly in the tray
    startHidden = false                                      // later windows always show
  })

  // The ✕ button: hide to the tray instead of quitting (unless the user switched that off).
  mainWindow.on('close', (event) => {
    if (quitting || !settings.closeToTray) return            // really closing: let it happen
    event.preventDefault()                                   // stop the close
    mainWindow?.hide()                                       // just hide the window
    if (!settings.noticeShown && process.platform === 'win32') {
      tray?.displayBalloon({ title: 'WeatherWise', content: 'Still running in the tray. Right-click the icon to quit.' })
      settings.noticeShown = true                            // tell the user only once
      saveSettings()
    }
  })

  mainWindow.on('session-end', () => {
    quitting = true                                          // Windows is shutting down: do not block it
  })

  mainWindow.on('closed', () => {
    mainWindow = null                                        // forget the window object
  })

  mainWindow.webContents.setWindowOpenHandler((details) => {
    shell.openExternal(details.url)
    return { action: 'deny' }
  })

  // HMR for renderer base on electron-vite cli.
  // Load the remote URL for development or the local html file for production.
  if (is.dev && process.env['ELECTRON_RENDERER_URL']) {
    mainWindow.loadURL(process.env['ELECTRON_RENDERER_URL'])
  } else {
    mainWindow.loadFile(join(__dirname, '../renderer/index.html'))
  }
}

// Only one copy of the app may run; a second launch just brings the first one forward.
if (!app.requestSingleInstanceLock()) {
  app.quit()
} else {
  app.on('second-instance', showWindow)

  // This method will be called when Electron has finished initialization and is ready to create browser windows.
  app.whenReady().then(() => {
    // Set app user model id for windows
    electronApp.setAppUserModelId('com.electron')
    loadSettings()                                           // read the saved tray settings

    // Default open or close DevTools by F12 in development
    // and ignore CommandOrControl + R in production.
    app.on('browser-window-created', (_, window) => {
      optimizer.watchWindowShortcuts(window)
    })

    // IPC test
    ipcMain.on('ping', () => console.log('pong'))

    // The Settings screen asks for the current desktop settings.
    ipcMain.handle('app:get-settings', () => ({
      closeToTray: settings.closeToTray,
      openAtLogin: app.getLoginItemSettings().openAtLogin,
      loginSupported: !is.dev                                // start-with-Windows only makes sense in the installed app
    }))

    // The Settings screen switches "keep running in the tray" on or off.
    ipcMain.handle('app:set-close-to-tray', (_event, value: unknown) => {
      settings.closeToTray = value === true
      saveSettings()
    })

    // The Settings screen switches "start with Windows" on or off.
    ipcMain.handle('app:set-open-at-login', (_event, value: unknown) => {
      if (is.dev) return false                               // in development this would register the wrong program
      app.setLoginItemSettings({ openAtLogin: value === true, args: ['--hidden'] }) // start hidden in the tray
      return app.getLoginItemSettings().openAtLogin
    })

    createTray()
    createWindow()

    app.on('activate', function () {
      // On macOS it's common to re-create a window in the app when the dock icon is clicked.
      if (BrowserWindow.getAllWindows().length === 0) createWindow()
    })
  })

  // Quit from the tray or by closing with the tray option off: let every window really close.
  app.on('before-quit', () => {
    quitting = true
    tray?.destroy()                                          // remove the icon so no ghost stays near the clock
  })

  // Quit when all windows are closed, except on macOS.
  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') {
      app.quit()
    }
  })
}