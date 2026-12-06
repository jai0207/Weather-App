import type { SavedCity } from '../../state/locations'   // one saved city
import { getTheme } from '../../theme/conditionTheme'    // condition -> gradient + emoji
import { whole } from '../../utils/weatherView'          // rounding helper
import type { CityCardData } from './useCitySummaries'   // the numbers for the card

// What the parent must give this card.
interface CityCardProps {
  city: SavedCity          // name and country come from here
  data?: CityCardData      // the weather numbers; missing while loading or when the request failed
  loading: boolean         // true while the numbers are still on their way
  isActive: boolean        // true if this is the city shown on the dashboard
  canRemove: boolean       // false when it is the last saved city
  onSelect: () => void     // called when the card is clicked
  onRemove: () => void     // called when the × is clicked
}

function CityCard({ city, data, loading, isActive, canRemove, onSelect, onRemove }: CityCardProps): React.JSX.Element {
  // Pick the gradient and emoji that match this city's weather (only when we have data).
  const theme = data ? getTheme(data.condition.code, data.condition.isDay) : null

  return (
    <div className="city-wrap">
      {/* The whole card is one button. Its background is the weather gradient. */}
      <button
        className={`city-card${isActive ? ' active' : ''}${data ? '' : ' empty'}`}
        style={theme ? { backgroundImage: theme.background } : undefined}
        onClick={onSelect}
      >
        <div className="city-info">
          <span className="city-name">
            {city.name}
            {city.country ? `, ${city.country}` : ''}
          </span>
          <span className="city-condition">
            {data ? data.condition.label : loading ? 'Loading…' : 'Unavailable'}
          </span>
          {data && (
            <span className="city-range">
              H {whole(data.tempMax)}° · L {whole(data.tempMin)}°
            </span>
          )}
        </div>
        {data && theme && (
          <div className="city-temp">
            {whole(data.temperature)}° <span className="city-icon">{theme.icon}</span>
          </div>
        )}
      </button>

      {/* The remove button sits on top of the card's corner (a button cannot be inside a button). */}
      {canRemove && (
        <button className="city-remove-btn" onClick={onRemove} aria-label={`Remove ${city.name}`}>
          ×
        </button>
      )}
    </div>
  )
}

export default CityCard // lets CityList import it