import type { WeatherResponse } from '../../api/types'   // the contract type
import { useLocations } from '../../state/locations'     // saved cities + active city + preview city
import { useSettings } from '../../state/settings'       // the chosen units
import { useView } from '../../state/view'               // lets the button open the globe
import { getTheme } from '../../theme/conditionTheme'    // condition -> background gradient + emoji
import { countryName } from '../../utils/country'        // "IN" -> "India"
import { convertSpeed, convertTemp, speedLabel, tempSymbol } from '../../utils/units' // unit conversion
import { placeLabel, whole } from '../../utils/weatherView' // display helpers
import WeatherTint from '../globe/WeatherTint'           // the soft weather glow around the edges
import UpdatedLabel from '../shell/UpdatedLabel'         // "Updated 3 min ago"
import CityPager from './CityPager'                      // the 01 02 03 pager
import './places.css'                                    // styles for this screen

// The weather of the shown city arrives as a prop from App.
interface PlacesScreenProps {
  weather: WeatherResponse
}

function PlacesScreen({ weather }: PlacesScreenProps): React.JSX.Element {
  const units = useSettings((state) => state.units)              // °C or °F
  const setView = useView((state) => state.setView)              // switch to another screen
  const { savedCities, activeCityId, previewCity, setActiveCity } = useLocations() // the cities for the pager

  const condition = weather.current.condition                    // the live condition right now
  const theme = getTheme(condition.code, condition.isDay)        // gradient + emoji for this weather

  // The shown city's position in the saved list; -1 when it is only a preview that was never saved.
  const activeIndex = previewCity ? -1 : savedCities.findIndex((c) => c.id === activeCityId)

  // Convert a number from the units the data came in to the units the user chose, then round it.
  const from = weather.units.temperature                         // the unit the backend used, e.g. "C"
  const t = (value: number): number => whole(convertTemp(value, from, units))

  // The huge word in the background is the COUNTRY ("China"); with no country it falls back to the city name.
  const country = countryName(weather.location.country)
  const bigName = country || weather.location.name || placeLabel(weather.location)

  // The small line above the headline is the CITY ("Shanghai").
  const cityLine = weather.location.name || placeLabel(weather.location)

  return (
    <div className="places" style={{ background: theme.background }}>
      {/* The weather glow around the edges (behind everything). */}
      <WeatherTint code={condition.code} isDay={condition.isDay} />

      {/* A dark fade at the bottom so the small text stays readable on bright scenes. */}
      <div className="places-shade" />

      {/* The huge, faded country name. */}
      <div className="places-bigname" aria-hidden="true">
        {bigName}
      </div>

      {/* The text block: city, condition, summary, the update time and the button that opens the globe. */}
      <div className="places-info">
        <span className="places-country">{cityLine}</span>
        <h1 className="places-condition">
          {theme.icon} {weather.current.headline}
        </h1>
        <p className="places-summary">{weather.current.summary}</p>
        <UpdatedLabel isStale={weather.meta?.isStale} />

        {/* The globe flies to the shown city on its own when it opens (it follows the active or previewed city). */}
        <button className="uncover-btn" onClick={() => setView('globe')}>
          <span className="uncover-icon">🌍</span>
          Uncover location
        </button>
      </div>

      {/* The bottom bar: four stats on the left, the pager on the right. */}
      <div className="places-bottom">
        <div className="places-stats">
          <div className="stat">
            <span className="stat-label">Humidity</span>
            <span className="stat-value">{whole(weather.current.humidity)}%</span>
          </div>
          <div className="stat">
            <span className="stat-label">Wind</span>
            <span className="stat-value">
              {whole(convertSpeed(weather.current.windSpeed, weather.units.speed, units))} {speedLabel(units)}
            </span>
          </div>
          <div className="stat">
            <span className="stat-label">Temperature</span>
            <span className="stat-value">
              {t(weather.current.temperature)}° {tempSymbol(units)}
            </span>
          </div>
          <div className="stat">
            <span className="stat-label">Feels like</span>
            <span className="stat-value">{t(weather.current.feelsLike)}°</span>
          </div>
        </div>

        <CityPager cities={savedCities} activeIndex={activeIndex} onSelect={setActiveCity} />
      </div>
    </div>
  )
}

export default PlacesScreen // lets App.tsx import it