import { useEffect, useState } from 'react'                    // React hooks
import { useSettings, type Units } from '../../state/settings' // the saved settings + actions
import './settings.css'                                         // styles for this screen

// The two choices for the unit switch.
const UNIT_OPTIONS: { id: Units; label: string; hint: string }[] = [
  { id: 'metric', label: '°C', hint: 'Celsius, km/h' },        // metric
  { id: 'imperial', label: '°F', hint: 'Fahrenheit, mph' }     // imperial
]

// The two choices for each on/off switch.
const ON_OFF = [
  { value: true, label: 'On' },                                // switched on
  { value: false, label: 'Off' }                               // switched off
]

// A reusable On/Off row, so the same code is not written twice.
interface ToggleProps {
  title: string                                                // heading text
  value: boolean                                               // current setting
  onChange: (value: boolean) => void                           // saves the new setting
  hint?: string                                                // optional small explanation under the switch
}

function Toggle({ title, value, onChange, hint }: ToggleProps): React.JSX.Element {
  return (
    <section className="settings-section">
      <h2 className="settings-label">{title}</h2>
      <div className="unit-switch">
        {ON_OFF.map((o) => (
          <button
            key={o.label}
            className={o.value === value ? 'unit-btn active' : 'unit-btn'} // highlight the choice
            onClick={() => onChange(o.value)}                  // save it
          >
            <span className="unit-main">{o.label}</span>
          </button>
        ))}
      </div>
      {hint && <p className="settings-note">{hint}</p>}
    </section>
  )
}

function SettingsScreen(): React.JSX.Element {
  // Read the current settings and the actions that change them.
  const {
    units, displayName, showBuddy, buddyVoiceEnabled,
    setUnits, setDisplayName, setShowBuddy, setBuddyVoiceEnabled
  } = useSettings()

  // The desktop settings live in the main process; null until they have arrived (or if they cannot be read).
  const [desktop, setDesktop] = useState<AppSettings | null>(null)

  useEffect(() => {
    // An old preload (or a plain browser) has no desktop API: skip it and simply hide those switches.
    if (typeof window.api?.getAppSettings !== 'function') return
    window.api
      .getAppSettings()
      .then(setDesktop)                                        // show the desktop switches
      .catch(() => setDesktop(null))                           // any problem: keep them hidden
  }, [])

  // Switch "keep running in the tray" and remember it.
  const changeCloseToTray = (value: boolean): void => {
    setDesktop((d) => (d ? { ...d, closeToTray: value } : d))  // update the screen at once
    void window.api.setCloseToTray(value)                      // save it in the main process
  }

  // Switch "start with Windows"; the main process answers with the real result.
  const changeOpenAtLogin = (value: boolean): void => {
    window.api.setOpenAtLogin(value).then((actual) => {
      setDesktop((d) => (d ? { ...d, openAtLogin: actual } : d))
    })
  }

  return (
    <div className="settings">
      <div className="settings-card">
        <h1 className="settings-title">Settings</h1>
        <p className="settings-note">Sorami (空見) &mdash; sky-watching desktop console.</p>

        {/* Units: the chosen button is highlighted. */}
        <section className="settings-section">
          <h2 className="settings-label">Units</h2>
          <div className="unit-switch">
            {UNIT_OPTIONS.map((o) => (
              <button
                key={o.id}
                className={o.id === units ? 'unit-btn active' : 'unit-btn'}
                onClick={() => setUnits(o.id)}                 // saved straight away
              >
                <span className="unit-main">{o.label}</span>
                <span className="unit-hint">{o.hint}</span>
              </button>
            ))}
          </div>
        </section>

        {/* Display name for the dashboard greeting. */}
        <section className="settings-section">
          <h2 className="settings-label">Your name</h2>
          <input
            className="settings-input"
            placeholder="Shown as a welcome on the dashboard"
            value={displayName}
            maxLength={30}                                     // keeps the greeting short
            onChange={(e) => setDisplayName(e.target.value)}   // saved on every key press
          />
        </section>

        {/* The two buddy switches. */}
        <Toggle title="Weather buddy" value={showBuddy} onChange={setShowBuddy} />
        <Toggle title="Buddy voice" value={buddyVoiceEnabled} onChange={setBuddyVoiceEnabled} />

        {/* The desktop switches: only shown once the main process has answered. */}
        {desktop && (
          <>
            <Toggle
              title="Keep running in the tray"
              value={desktop.closeToTray}
              onChange={changeCloseToTray}
              hint="The window's close button hides the app. Quit from the tray icon."
            />
            <Toggle
              title="Start with Windows"
              value={desktop.openAtLogin}
              onChange={changeOpenAtLogin}
              hint={
                desktop.loginSupported
                  ? 'Starts quietly in the tray when you sign in.'
                  : 'Works in the installed app, not while running npm run dev.'
              }
            />

            {/* The mini widget: one button that opens the small always-on-top window. */}
            <section className="settings-section">
              <h2 className="settings-label">Mini widget</h2>
              <div className="unit-switch">
                <button className="unit-btn" onClick={() => void window.api.openWidget()}>
                  <span className="unit-main">Open</span>
                </button>
              </div>
              <p className="settings-note">
                A small window that stays on top of other windows. Press Alt+W anywhere to quick-peek or hide it, or drag its top bar to move it.
              </p>
            </section>
          </>
        )}

        <p className="settings-note">Your settings are saved on this computer.</p>
      </div>
    </div>
  )
}

export default SettingsScreen // lets App.tsx import it