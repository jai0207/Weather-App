import { useState } from 'react'                         // React hook for the language switch
import { usePlaceInfo } from '../../hooks/usePlaceInfo'  // loads the photo and the texts
import { countryName } from '../../utils/country'        // "IN" -> "India"
import './placeCard.css'                                 // styles for the card

// The place the card is about (the same shape as a world city).
interface PlaceCardPlace {
  name: string
  country: string
  lat: number
  lng: number
  population: number
}

// What the card needs from its parent.
interface PlaceCardProps {
  place: PlaceCardPlace
  isSaved: boolean        // true: the button says "Open"; false: "Save"
  onSave: () => void      // Save or Open was pressed
  onClose: () => void     // the × was pressed
}

// Only links to Wikipedia are shown, so a strange address from outside can never be opened.
function isWikiLink(url: string): boolean {
  return /^https:\/\/[a-z-]+\.wikipedia\.org\//i.test(url)
}

function PlaceCard({ place, isSaved, onSave, onClose }: PlaceCardProps): React.JSX.Element {
  // The Wikipedia data for this place.
  const { info, loading } = usePlaceInfo(place.name, place.country, place.lat, place.lng)

  // false = English text, true = text in the local language. The parent gives every place its own card, so this starts at English each time.
  const [showLocal, setShowLocal] = useState(false)

  const country = countryName(place.country)                       // "China"
  const local = info?.local ?? null                                // the local-language text, if any
  const shown = showLocal && local ? local : null                  // the local text, only while its tab is selected

  // The texts for the selected language.
  const description = shown ? shown.description : info?.description ?? ''
  const extract = shown ? shown.extract : info?.extract ?? ''
  const sourceUrl = shown ? shown.pageUrl : info?.pageUrl ?? ''
  const people = place.population > 0 ? `${place.population.toLocaleString('en-US')} people` : ''
  const photoUrl = info?.photo ? info.photo.url.replace(/"/g, '%22') : '' // a quote in the address would break the CSS

  return (
    <div className="pc-card" role="dialog" aria-label={`About ${place.name}`}>
      {/* The photo header: the picture, a dark fade, the name and the close button. */}
      <div className={loading ? 'pc-header pc-shimmer' : 'pc-header'}>
        {photoUrl && <div key={photoUrl} className="pc-photo" style={{ backgroundImage: `url("${photoUrl}")` }} />}
        <div className="pc-fade" />
        <button className="pc-close" onClick={onClose} aria-label="Close">
          ×
        </button>
        <div className="pc-title">
          <h2>{place.name}</h2>
          {country && <span>{country}</span>}
        </div>
      </div>

      <div className="pc-body">
        {/* While the data is on its way: grey shimmering lines. */}
        {loading && (
          <div className="pc-skeleton" aria-label="Loading">
            <span className="pc-skel pc-w60" />
            <span className="pc-skel" />
            <span className="pc-skel" />
            <span className="pc-skel pc-w80" />
          </div>
        )}

        {/* Nothing found: a clean card without a photo. */}
        {!loading && !info && <p className="pc-muted">No description found for this place.</p>}

        {!loading && info && (
          <>
            {description && (
              <p className="pc-desc" lang={shown?.lang ?? 'en'} dir={shown?.dir ?? 'ltr'}>
                {description}
              </p>
            )}

            {/* The language switch: only when the place has a local-language article. */}
            {local && (
              <div className="pc-tabs" role="tablist">
                <button className={showLocal ? 'pc-tab' : 'pc-tab active'} onClick={() => setShowLocal(false)}>
                  English
                </button>
                <button
                  className={showLocal ? 'pc-tab active' : 'pc-tab'}
                  onClick={() => setShowLocal(true)}
                  lang={local.lang}
                >
                  {local.languageLabel}
                </button>
              </div>
            )}

            {/* The text came from the country page, so we say so. */}
            {info.fromCountry && info.countryLabel && <span className="pc-about">About {info.countryLabel}</span>}

            <p className="pc-extract" lang={shown?.lang ?? 'en'} dir={shown?.dir ?? 'ltr'}>
              {extract}
            </p>

            {/* The source line the Wikipedia licence asks for. Links open in the normal browser. */}
            {isWikiLink(sourceUrl) && (
              <div className="pc-source">
                Source:{' '}
                <a href={sourceUrl} target="_blank" rel="noreferrer">
                  Wikipedia
                </a>
                {info.photo && isWikiLink(info.photo.credit) && (
                  <>
                    {' · '}Photo:{' '}
                    <a href={info.photo.credit} target="_blank" rel="noreferrer">
                      {info.photo.title}
                    </a>
                  </>
                )}
              </div>
            )}
          </>
        )}

        {/* The bottom row: the population and the Save / Open button. */}
        <div className="pc-footer">
          <span className="pc-people">{people}</span>
          <button className="pc-save" onClick={onSave}>
            {isSaved ? 'Open' : 'Save'}
          </button>
        </div>
      </div>
    </div>
  )
}

export default PlaceCard // lets EarthGlobe import it