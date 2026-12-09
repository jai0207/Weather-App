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
}

function Toggle({ title, value, onChange }: ToggleProps): React.JSX.Element {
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
    </section>
  )
}

function SettingsScreen(): React.JSX.Element {
  // Read the current settings and the actions that change them.
  const {
    units, displayName, showBuddy, buddyVoiceEnabled,
    setUnits, setDisplayName, setShowBuddy, setBuddyVoiceEnabled
  } = useSettings()

  return (
    <div className="settings">
      <div className="settings-card">
        <h1 className="settings-title">Settings</h1>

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

        <p className="settings-note">Your settings are saved on this computer.</p>
      </div>
    </div>
  )
}

export default SettingsScreen // lets App.tsx import it