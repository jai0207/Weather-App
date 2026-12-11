import type { SavedCity } from '../../state/locations'   // one saved city
import { useSettings } from '../../state/settings'       // the chosen units
import { getTheme } from '../../theme/conditionTheme'    // condition -> gradient
import { countryName } from '../../utils/country'        // "IN" -> "India"
import { convertTemp } from '../../utils/units'          // °C <-> °F
import { whole } from '../../utils/weatherView'          // rounding helper
import ConditionIcon from '../../components/ConditionIcon' // animated SVG icon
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
  const units = useSettings((state) => state.units)       // °C or °F, chosen in Settings
  const theme = data ? getTheme(data.condition.code, data.condition.isDay) : null // gradient + emoji, only with data
  const t = (value: number): number => whole(convertTemp(value, 'C', units))      // the card numbers always arrive in °C

  return (
    <div className="city-wrap">
      {/* The whole card is one button. A crisp dark scrim keeps vibrant weather gradients readable. */}
      <button
        className={`city-card${isActive ? ' active' : ''}${data ? '' : ' empty'}`}
        style={
          theme
            ? {
                backgroundImage: `linear-gradient(105deg, rgba(6, 12, 26, 0.62) 0%, rgba(6, 12, 26, 0.34) 100%), ${theme.background}`
              }
            : undefined
        }
        onClick={onSelect}
      >
        <div className="city-info">
          <span className="city-name">
            {city.name}
            {city.country ? `, ${countryName(city.country)}` : ''}
          </span>
          <span className="city-condition">
            {data ? data.condition.label : loading ? 'Loading…' : 'Unavailable'}
          </span>
          {data && (
            <span className="city-range">
              H {t(data.tempMax)}° · L {t(data.tempMin)}°
            </span>
          )}
        </div>
        {data && theme && (
          <div className="city-temp">
            {t(data.temperature)}°{' '}
            <span className="city-icon">
              <ConditionIcon code={data.condition.code} isDay={data.condition.isDay} size={24} />
            </span>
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