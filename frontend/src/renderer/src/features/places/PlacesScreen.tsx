import { useState } from 'react'                         // remembers which photo has finished loading
import type { WeatherResponse } from '../../api/types'   // the contract type
import { usePlacePhoto } from '../../hooks/usePlacePhoto' // finds a photo for the shown city
import { useLocations } from '../../state/locations'     // saved cities + active city + preview city
import { useSettings } from '../../state/settings'       // the chosen units
import { useView } from '../../state/view'               // lets the button open the globe
import { getTheme } from '../../theme/conditionTheme'    // condition -> background gradient + accent
import { countryName } from '../../utils/country'        // "IN" -> "India"
import { convertSpeed, convertTemp, speedLabel, tempSymbol } from '../../utils/units' // unit conversion
import { placeLabel, whole } from '../../utils/weatherView' // display helpers
import ConditionIcon from '../../components/ConditionIcon' // animated SVG weather icons
import WeatherParticles from '../effects/WeatherParticles' // NEW: rain, snow and mist over the photo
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

  // The CITY is the big word in the background ("Shanghai"); the country is the small line.
  const cityLine = weather.location.name || placeLabel(weather.location)
  const country = countryName(weather.location.country)         // "China", or empty
  const bigName = cityLine                                       // NEW: the city, not the country

  // The photo of this place (null while loading, or when none exists).
  const photo = usePlacePhoto(cityLine, weather.location.country)

  // The address of the photo that has finished downloading. We only fade it in once it is fully loaded,
  // so the screen never shows a half-drawn picture.
  const [loadedUrl, setLoadedUrl] = useState('')
  const photoReady = photo !== null && loadedUrl === photo.url

  // Long names ("Rio de Janeiro") get a smaller font so they never get cut off at the edges.
  const bigFontSize = `clamp(48px, min(12vw, ${100 / Math.max(bigName.length, 6)}vw), 200px)`

  const placesStyle = {
    background: theme.background,
    '--weather-accent': theme.accent,
    '--weather-accent-soft': theme.accentSoft
  } as React.CSSProperties

  return (
    // The gradient stays as the base layer: it shows while the photo loads and when there is no photo.
    <div className="places" style={placesStyle}>
      {/* LAYER 1: the photo of the place, fading in once loaded. */}
      {photo && (
        <img
          className={photoReady ? 'places-photo visible' : 'places-photo'}
          src={photo.url}
          alt=""                                                  // decoration only
          onLoad={() => setLoadedUrl(photo.url)}                  // mark it ready to fade in
        />
      )}

      {/* LAYER 2: the weather glow around the edges. */}
      <WeatherTint code={condition.code} isDay={condition.isDay} />

      {/* LAYER 3: a dark fade so the small text stays readable on bright photos. */}
      <div className="places-shade" />

      {/* NEW: falling rain, snow or mist over the photo. */}
      <WeatherParticles code={condition.code} />

      {/* The huge, faded city name. NEW: a soft dark halo so it stays readable on bright photos. */}
      <div
        className="places-bigname"
        style={{ fontSize: bigFontSize, filter: 'drop-shadow(0 4px 24px rgba(0, 0, 0, 0.55))' }}
        aria-hidden="true"
      >
        {bigName}
      </div>

      {/* A small credit for the picture. */}
      {photoReady && <div className="places-credit">Photo: Wikipedia ({photo.title})</div>}

      {/* The text block: country, condition, summary, the update time and the button that opens the globe. */}
      <div className="places-info">
        {country && <span className="places-country">{country}</span>}
        <h1 className="places-condition">
          <ConditionIcon code={condition.code} isDay={condition.isDay} size={34} />
          <span>{weather.current.headline}</span>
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