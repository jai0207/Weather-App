// Only the type is needed from the contract.
import type { CitySummary } from '../../api/types'
// Reuse the existing gradient + emoji lookup so cards match the dashboard look.
import { getTheme } from '../../theme/conditionTheme'

// What this component receives from its parent.
interface CityCardProps {
  summary: CitySummary              // the data to show
  isActive: boolean                 // true if this city is the one on the dashboard
  onSelect: (id: string) => void    // called with the city id when the card is clicked
}

export function CityCard({ summary, isActive, onSelect }: CityCardProps) {
  // Ask the theme for this city's own background and icon (day or night).
  const { background, icon } = getTheme(summary.condition.code, summary.condition.isDay)

  return (
    <button
      // Add the "active" class only for the selected city, so CSS can highlight it.
      className={`city-card${isActive ? ' city-card--active' : ''}`}
      style={{ background }} // per-city gradient set inline because it changes with the data
      onClick={() => onSelect(summary.id)} // tell the parent which city was picked
    >
      <div className="city-card__top">
        <span className="city-card__name">{summary.name}</span>
        <span className="city-card__icon">{icon}</span>
      </div>
      <div className="city-card__temp">{summary.temperature}°</div>
      <div className="city-card__range">
        {summary.condition.label} · H:{summary.tempMax}° L:{summary.tempMin}°
      </div>
    </button>
  )
}