import { useState } from 'react'                          // React hook
import { useLocations } from '../../state/locations'      // saved cities + actions
import { countryName } from '../../utils/country'         // "IN" -> "India"
import './drawer.css'                                     // styles for the drawer

function SavedDrawer(): React.JSX.Element {
  const { savedCities, activeCityId, setActiveCity, removeCity } = useLocations() // what the drawer needs
  const [open, setOpen] = useState(false)                 // is the drawer slid out?

  return (
    <>
      {/* The button that opens the drawer; it sits at the bottom left of the screen. */}
      <button className="drawer-toggle" onClick={() => setOpen(true)}>
        Cities ({savedCities.length})
      </button>

      {/* The drawer itself. The "open" class slides it into view. */}
      <aside className={open ? 'drawer open' : 'drawer'}>
        <div className="drawer-header">
          <span className="drawer-title">My cities</span>
          <button className="drawer-close" onClick={() => setOpen(false)} aria-label="Close">
            ×
          </button>
        </div>

        <p className="muted">Use the search bar at the top to add more cities.</p>

        <div className="drawer-list">
          {savedCities.map((c) => (
            <div key={c.id} className={c.id === activeCityId ? 'city-row active' : 'city-row'}>
              <button className="city-main" onClick={() => setActiveCity(c.id)}>
                {c.name}
                {c.country ? `, ${countryName(c.country)}` : ''}
              </button>
              {/* The last city can't be removed, so the app always has something to show. */}
              <button
                className="city-remove"
                onClick={() => removeCity(c.id)}
                disabled={savedCities.length <= 1}
                aria-label={`Remove ${c.name}`}
              >
                ×
              </button>
            </div>
          ))}
        </div>
      </aside>
    </>
  )
}

export default SavedDrawer // lets GlobeScreen import it