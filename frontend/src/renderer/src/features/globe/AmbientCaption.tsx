import { useEffect, useRef } from 'react'                // React hooks
import { usePlaceInfo } from '../../hooks/usePlaceInfo'  // Wikipedia text + photo
import { countryName } from '../../utils/country'        // "IN" -> "India"
import './ambient.css'                                   // styles

// The place that was clicked.
interface AmbientCaptionProps {
  place: { name: string; country: string; lat: number; lng: number }
  onDone: () => void // called when the caption has faded away
}

const SHOW_MS = 12000 // how long the caption stays (must match the 12s in ambient.css)

// Keeps only the first two sentences, and never more than about 280 characters.
function twoSentences(text: string): string {
  const short = text.split(/(?<=[.!?])\s+/).slice(0, 2).join(' ') // split after . ! ?
  return short.length > 280 ? `${short.slice(0, 277)}…` : short   // cut very long text
}

function AmbientCaption({ place, onDone }: AmbientCaptionProps): React.JSX.Element {
  const { info } = usePlaceInfo(place.name, place.country, place.lat, place.lng) // the Wikipedia data
  const doneRef = useRef(onDone)                       // always the latest callback
  useEffect(() => {
    doneRef.current = onDone                           // keep it up to date without restarting the timer
  })

  // Remove the caption after SHOW_MS. The parent gives each place its own key, so a new click starts a new timer.
  useEffect(() => {
    const id = setTimeout(() => doneRef.current(), SHOW_MS)
    return () => clearTimeout(id)                      // cancel if the caption goes away first
  }, [])

  const country = countryName(place.country)           // "China"
  const photoUrl = info?.photo ? info.photo.url.replace(/"/g, '%22') : '' // a quote would break the CSS

  return (
    <div className="ambient-caption">
      {/* A soft, blurred photo behind the text. */}
      {photoUrl && <div className="ambient-photo" style={{ backgroundImage: `url("${photoUrl}")` }} />}
      <div className="ambient-caption-text">
        <h2>{place.name}</h2>
        {country && <span>{country}</span>}
        {info?.extract && <p>{twoSentences(info.extract)}</p>}
      </div>
    </div>
  )
}

export default AmbientCaption