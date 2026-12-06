import { useSettings, type Units } from '../../state/settings' // the saved settings + actions
import './settings.css'                                         // styles for this screen

// The two choices for the unit switch.
const UNIT_OPTIONS: { id: Units; label: string; hint: string }[] = [
  { id: 'metric', label: '°C', hint: 'Celsius, km/h' },
  { id: 'imperial', label: '°F', hint: 'Fahrenheit, mph' }
]

function SettingsScreen(): React.JSX.Element {
  // Read the current settings and the actions that change them.
  const { units, displayName, setUnits, setDisplayName } = useSettings()

  return (
    <div className="settings">
      <div className="settings-card">
        <h1 className="settings-title">Settings</h1>

        {/* Units: two buttons, the chosen one is highlighted. */}
        <section className="settings-section">
          <h2 className="settings-label">Units</h2>
          <div className="unit-switch">
            {UNIT_OPTIONS.map((o) => (
              <button
                key={o.id}
                className={o.id === units ? 'unit-btn active' : 'unit-btn'}
                onClick={() => setUnits(o.id)} // saved to disk straight away
              >
                <span className="unit-main">{o.label}</span>
                <span className="unit-hint">{o.hint}</span>
              </button>
            ))}
          </div>
        </section>

        {/* Display name: shown as "Welcome, Name" on the dashboard. */}
        <section className="settings-section">
          <h2 className="settings-label">Your name</h2>
          <input
            className="settings-input"
            placeholder="Shown as a welcome on the dashboard"
            value={displayName}
            maxLength={30}                                // keeps the greeting from becoming huge
            onChange={(e) => setDisplayName(e.target.value)} // saved on every key press
          />
        </section>

        <p className="settings-note">Your settings are saved on this computer.</p>
      </div>
    </div>
  )
}

export default SettingsScreen // lets App.tsx import it