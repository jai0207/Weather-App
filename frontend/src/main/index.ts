import { app, shell, BrowserWindow, ipcMain, Menu, Tray, nativeImage, screen, globalShortcut } from 'electron' // Electron parts we use
import { join } from 'path'                                  // builds file paths
import { readFileSync, writeFileSync } from 'fs'             // saves our small settings file
import { electronApp, optimizer, is } from '@electron-toolkit/utils' // template helpers
import icon from '../../resources/icon.png?asset'            // the app icon (also used for the tray)

// The settings the main process must know even before the page has loaded.
interface SavedSettings {
  closeToTray: boolean                                       // true: the window's ✕ hides the app instead of quitting
  noticeShown: boolean                                       // true: we already told the user "still running in the tray"
  widgetPos: { x: number; y: number } | null                 // where the mini widget was last left (null = never moved)
}

// What the focus timer reports (same shape as FocusLive in index.d.ts).
interface FocusLive {
  phase: 'work' | 'break'                                    // focus session or break
  status: 'idle' | 'running' | 'paused'                      // what the timer is doing
  endAt: number | null                                       // clock time when it ends (running only)
  remainingMs: number                                        // time left (idle or paused)
}

const WIDGET_W = 312                                         // mini widget width in pixels
const WIDGET_H = 196                                         // mini widget height in pixels

let settings: SavedSettings = { closeToTray: true, noticeShown: false, widgetPos: null } // used until the file is read
let mainWindow: BrowserWindow | null = null                  // the one app window
let widgetWindow: BrowserWindow | null = null                // the small always-on-top window (null = closed)
let tray: Tray | null = null                                 // the icon near the clock
let quitting = false                                         // true once the app is really closing
let startHidden = process.argv.includes('--hidden')          // Windows startup launches us with this flag
let focusLive: FocusLive = { phase: 'work', status: 'idle', endAt: null, remainingMs: 0 } // last focus state we heard
let weatherSummary = ''                                      // active city + temp shown in the tray tooltip
let tooltipTimer: ReturnType<typeof setInterval> | null = null // refreshes the tooltip while the timer runs

const settingsPath = (): string => join(app.getPath('userData'), 'app-settings.json') // where we save

// Reads the saved settings; a missing or broken file simply keeps the defaults.
function loadSettings(): void {
  try {
    const raw = JSON.parse(readFileSync(settingsPath(), 'utf8'))
    const p = raw.widgetPos                                  // the saved widget position, if any
    settings = {
      closeToTray: raw.closeToTray !== false,
      noticeShown: raw.noticeShown === true,
      // accept the position only when both numbers are really numbers
      widgetPos: p && typeof p.x === 'number' && typeof p.y === 'number' ? { x: p.x, y: p.y } : null
    }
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

// Checks data that came from a window and returns a safe FocusLive (or null if it is nonsense).
function cleanFocus(value: unknown): FocusLive | null {
  if (typeof value !== 'object' || value === null) return null
  const v = value as Record<string, unknown>
  if (v.phase !== 'work' && v.phase !== 'break') return null
  if (v.status !== 'idle' && v.status !== 'running' && v.status !== 'paused') return null
  return {
    phase: v.phase,
    status: v.status,
    endAt: typeof v.endAt === 'number' ? v.endAt : null,
    remainingMs: typeof v.remainingMs === 'number' ? v.remainingMs : 0
  }
}

// Turns milliseconds into "MM:SS".
function formatMs(ms: number): string {
  const total = Math.ceil(Math.max(0, ms) / 1000)            // whole seconds, rounded up
  const m = Math.floor(total / 60)
  const s = total % 60
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
}

// Sets the tray tooltip from the focus state and active weather, refreshing once a second while counting down.
function updateTooltip(): void {
  const f = focusLive
  const name = f.phase === 'work' ? 'Focus' : 'Break'       // which part we are in
  const wx = weatherSummary ? ` · ${weatherSummary}` : ''
  if (f.status === 'running' && f.endAt !== null) {
    tray?.setToolTip(`WeatherWise · ${name} ${formatMs(f.endAt - Date.now())}${wx}`) // live countdown
    if (tooltipTimer === null) tooltipTimer = setInterval(updateTooltip, 1000)       // keep it fresh
    return
  }
  if (tooltipTimer !== null) clearInterval(tooltipTimer)    // not running: stop refreshing
  tooltipTimer = null
  if (f.status === 'paused') {
    tray?.setToolTip(`WeatherWise · ${name} ${formatMs(f.remainingMs)} (paused)${wx}`)
  } else {
    tray?.setToolTip(weatherSummary ? `WeatherWise · ${weatherSummary}` : 'WeatherWise')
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

// Chooses where the widget opens: the saved spot if it is still on a screen, else the bottom-right corner.
function widgetStartPosition(): { x: number; y: number } {
  const saved = settings.widgetPos                           // last known spot
  if (saved) {
    // Is the whole widget inside the usable area of at least one connected screen?
    const visible = screen.getAllDisplays().some((d) => {
      const a = d.workArea                                   // the screen area without the taskbar
      return (
        saved.x >= a.x && saved.y >= a.y &&
        saved.x + WIDGET_W <= a.x + a.width && saved.y + WIDGET_H <= a.y + a.height
      )
    })
    if (visible) return saved                                // still reachable: use it
  }
  const area = screen.getPrimaryDisplay().workArea           // fallback: main screen
  return { x: area.x + area.width - WIDGET_W - 20, y: area.y + area.height - WIDGET_H - 20 } // 20 px from the corner
}

// Opens the mini widget, or just brings it forward if it is already open.
function openWidget(): void {
  if (widgetWindow) {
    widgetWindow.show()                                      // un-hide
    widgetWindow.focus()                                     // bring to the front
    return
  }
  const pos = widgetStartPosition()                          // where to open
  widgetWindow = new BrowserWindow({
    width: WIDGET_W,
    height: WIDGET_H,
    x: pos.x,
    y: pos.y,
    useContentSize: true,                                    // the size means the page area, no border added
    frame: false,                                            // no title bar: the page draws its own drag bar
    resizable: false,                                        // fixed size
    maximizable: false,
    minimizable: false,
    fullscreenable: false,
    alwaysOnTop: true,                                       // stays above other windows
    skipTaskbar: true,                                       // no extra taskbar button
    show: false,                                             // show only when drawn, so there is no white flash
    backgroundColor: '#070f22',                              // same deep navy as the widget page
    roundedCorners: true,
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),       // same preload as the main window
      sandbox: false
    }
  })

  widgetWindow.on('ready-to-show', () => widgetWindow?.show()) // show once the page is drawn

  // 'moved' fires when a drag ends (Windows and macOS): remember the new spot.
  widgetWindow.on('moved', () => {
    if (!widgetWindow) return
    const [x, y] = widgetWindow.getPosition()                // current top-left corner
    settings.widgetPos = { x, y }
    saveSettings()
  })

  widgetWindow.on('closed', () => {
    widgetWindow = null                                      // forget the window object
  })

  // Same page as the app, with "#widget" so main.tsx knows to show the widget.
  if (is.dev && process.env['ELECTRON_RENDERER_URL']) {
    widgetWindow.loadURL(`${process.env['ELECTRON_RENDERER_URL']}#widget`)
  } else {
    widgetWindow.loadFile(join(__dirname, '../renderer/index.html'), { hash: 'widget' })
  }
}

// Toggles the always-on-top mini widget cleanly (for the Alt+W quick-peek hotkey and tray menu).
function toggleQuickPeek(): void {
  if (widgetWindow && !widgetWindow.isDestroyed()) {
    if (widgetWindow.isVisible()) {
      widgetWindow.hide()
    } else {
      widgetWindow.show()
      widgetWindow.focus()
    }
    return
  }
  openWidget()
}

// Creates the tray icon with its small menu.
function createTray(): void {
  const image = nativeImage.createFromPath(icon).resize({ width: 16, height: 16 }) // tray icons are tiny
  tray = new Tray(image)
  updateTooltip()                                            // text shown on hover (also shows the timer)
  tray.setContextMenu(
    Menu.buildFromTemplate([
      { label: 'Show WeatherWise', click: showWindow },               // open the window
      { label: 'Quick Peek Widget (Alt+W)', click: toggleQuickPeek }, // toggle the always-on-top window
      { type: 'separator' },
      { label: 'Quit', click: () => app.quit() }                      // really close the app
    ])
  )
  tray.on('click', showWindow)                               // a single click also opens it
}

function createWindow(): void {
  // Create the browser window with seamless edge-to-edge title bar overlay.
  mainWindow = new BrowserWindow({
    width: 1200,      // comfortable default width
    height: 800,      // tall enough for the cards, curve and weekday row
    minWidth: 900,    // stops the window being shrunk until the layout breaks
    minHeight: 650,   // same, for height
    show: false,
    autoHideMenuBar: true,
    backgroundColor: '#070d1c',
    titleBarStyle: 'hidden',
    ...(process.platform !== 'darwin'
      ? { titleBarOverlay: { color: '#00000000', symbolColor: '#f7faff', height: 36 } }
      : {}),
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
    widgetWindow?.close()                                    // the app is closing for real: close the widget too so the app can quit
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
    loadSettings()                                           // read the saved tray and widget settings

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

    // The Settings button opens the mini widget.
    ipcMain.handle('widget:open', () => {
      openWidget()
    })

    // The widget's ✕ closes the widget only.
    ipcMain.handle('widget:close', () => {
      widgetWindow?.close()
    })

    // A click on the widget brings the full app forward.
    ipcMain.handle('app:show-main', () => {
      showWindow()
    })

    // The main window reports the focus timer: remember it, update the tooltip, tell the widget.
    ipcMain.on('focus:update', (_event, value: unknown) => {
      const clean = cleanFocus(value)                        // ignore nonsense
      if (!clean) return
      focusLive = clean
      updateTooltip()
      if (widgetWindow && !widgetWindow.isDestroyed()) widgetWindow.webContents.send('focus:live', focusLive)
    })

    // The widget asks for the current focus state when it opens.
    ipcMain.handle('focus:get', () => focusLive)

    // The widget sends play/pause/reset commands back to the main window's focus store.
    ipcMain.on('focus:action', (_event, action: unknown) => {
      if (action !== 'toggle' && action !== 'reset') return
      if (mainWindow && !mainWindow.isDestroyed()) mainWindow.webContents.send('focus:action', action)
    })

    // The main window keeps the tray tooltip updated with active city + temperature.
    ipcMain.on('weather:summary', (_event, value: unknown) => {
      weatherSummary = typeof value === 'string' ? value.slice(0, 120) : ''
      updateTooltip()
    })

    try {
      globalShortcut.register('Alt+W', toggleQuickPeek)
    } catch (error) {
      console.warn('Could not register Alt+W quick-peek shortcut', error)
    }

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
    globalShortcut.unregisterAll()
    if (tooltipTimer !== null) clearInterval(tooltipTimer)   // stop the tooltip refresh
    tray?.destroy()                                          // remove the icon so no ghost stays near the clock
  })

  // Quit when all windows are closed, except on macOS.
  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') {
      app.quit()
    }
  })
}