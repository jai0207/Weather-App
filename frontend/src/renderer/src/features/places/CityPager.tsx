import { useEffect } from 'react'                        // React hook
import type { SavedCity } from '../../state/locations'   // one saved city
import { pagerWindow } from '../../utils/pagerWindow'    // which numbers to show

// How many numbers are visible at once. With more cities, the row slides along with the current one.
const MAX_VISIBLE = 6

// What the pager needs from its parent.
interface CityPagerProps {
  cities: SavedCity[]               // all saved cities, in order
  activeIndex: number               // the position of the shown city; -1 when the shown city is not saved
  onSelect: (id: string) => void    // called with a city's id when the user picks one
}

// Turns 0 into "01", 11 into "12".
const pad = (n: number): string => String(n + 1).padStart(2, '0')

function CityPager({ cities, activeIndex, onSelect }: CityPagerProps): React.JSX.Element | null {
  // Moves one city forward (+1) or back (-1). From an unsaved city it jumps to the first saved one.
  const step = (delta: number): void => {
    if (cities.length === 0) return                                    // nothing to step through
    const target = activeIndex < 0 ? 0 : Math.min(Math.max(activeIndex + delta, 0), cities.length - 1)
    onSelect(cities[target].id)                                        // select that city
  }

  // The arrow keys also step through the cities while this screen is open.
  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'ArrowLeft') step(-1)
      if (e.key === 'ArrowRight') step(1)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)          // remove the listener when the screen closes
  })                                                                   // no dependency list: always uses the latest "step"

  if (cities.length === 0) return null                                 // nothing to show

  // The window of numbers: centered on the active city, never past either end of the list.
  const { start, end } = pagerWindow(cities.length, activeIndex, MAX_VISIBLE)
  const visible = cities.slice(start, end)

  return (
    <div className="pager" aria-label="Saved cities">
      <button className="pager-arrow" onClick={() => step(-1)} aria-label="Previous city">
        ‹
      </button>

      {visible.map((city, i) => {
        const index = start + i                                        // the real position in the full list
        const isActive = index === activeIndex
        return (
          <div key={city.id} className="pager-slot">
            <button
              className={isActive ? 'pager-num active' : 'pager-num'}
              onClick={() => onSelect(city.id)}
              title={city.name}                                        // hover shows the city name
            >
              {pad(index)}
            </button>
            {/* The line after the active number, like in the reference design. */}
            {isActive && <span className="pager-line" />}
          </div>
        )
      })}

      <button className="pager-arrow" onClick={() => step(1)} aria-label="Next city">
        ›
      </button>
    </div>
  )
}

export default CityPager // lets PlacesScreen import it