import { useState } from 'react'                          // React hook
import { BellIcon } from '../../components/AppIcons'      // crisp bell icon
import type { WeatherAlert } from '../../api/types'       // the contract type for one alert

// Turns "2026-12-07T22:00:00+05:30" into "Dec 7, 10 PM". We read the text directly,
// because that time is already the city's own local time (no time zone maths needed).
function alertTime(iso: string): string {
  const m = /^\d{4}-(\d{2})-(\d{2})T(\d{2})/.exec(iso)   // pick out month, day and hour
  if (!m) return iso                                      // unexpected format: show it as it is
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
  const hour = Number(m[3])                               // 0 to 23
  const suffix = hour >= 12 ? 'PM' : 'AM'                 // before noon = AM
  return `${months[Number(m[1]) - 1]} ${Number(m[2])}, ${hour % 12 === 0 ? 12 : hour % 12} ${suffix}`
}

// What the bell needs: the list of alerts for the shown city.
interface AlertsBellProps {
  alerts: WeatherAlert[]
}

function AlertsBell({ alerts }: AlertsBellProps): React.JSX.Element {
  const [open, setOpen] = useState(false)                 // is the list showing?

  return (
    <div className="bell-wrap">
      {/* The bell button. It is dimmer when there is nothing to report. */}
      <button
        className={alerts.length > 0 ? 'bell-btn has-alerts' : 'bell-btn'}
        onClick={() => setOpen((o) => !o)}                // click toggles the list
        aria-label="Weather alerts"
      >
        <BellIcon size={18} />
        {/* The red count, only when there are alerts. */}
        {alerts.length > 0 && <span className="bell-badge">{alerts.length}</span>}
      </button>

      {/* The list. */}
      {open && (
        <div className="bell-panel">
          {alerts.length === 0 ? (
            <p className="bell-empty">No active alerts for this city.</p>
          ) : (
            alerts.map((a) => (
              <div key={a.id} className={`alert-item sev-${a.severity}`}>
                <div className="alert-top">
                  <span className="alert-event">{a.event}</span>
                  <span className="alert-sev">{a.severity}</span>
                </div>
                <div className="alert-headline">{a.headline}</div>
                <p className="alert-desc">{a.description}</p>
                <div className="alert-meta">
                  {alertTime(a.starts)} to {alertTime(a.ends)} · {a.source}
                </div>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  )
}

export default AlertsBell // lets GlobeScreen import it