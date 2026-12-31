
import { ClockIcon, SparklesIcon, SunriseIcon, SunsetIcon } from '../../components/AppIcons'
import { clockTime, dayLength, moonPhase, sunInfo } from '../../utils/sunMoon' // the calculations
import './sunMoon.css' // styles for this card

// What the card needs: the shown date and the place.
interface SunMoonCardProps {
  date: string // "2026-12-10", the selected day
  lat: number // latitude of the place
  lon: number // longitude of the place
  timezone: string // time zone the times are written in, e.g. "Asia/Kolkata"
}

function SunMoonCard({ date, lat, lon, timezone }: SunMoonCardProps): React.JSX.Element {
  const sun = sunInfo(date, lat, lon) // sun times for that day
  const moon = moonPhase(new Date(`${date}T12:00:00Z`)) // moon at midday UTC of that day

  return (
    <aside className="sun-card glass">
      <div className="sun-title">Sun &amp; moon</div>

      {/* An ordinary day: four rows. */}
      {sun.kind === 'normal' && (
        <>
          <div className="sun-row">
            <span className="sun-label"><SunriseIcon size={14} /> Sunrise</span>
            <span>{clockTime(sun.sunrise, timezone)}</span>
          </div>
          <div className="sun-row">
            <span className="sun-label"><SunsetIcon size={14} /> Sunset</span>
            <span>{clockTime(sun.sunset, timezone)}</span>
          </div>
          <div className="sun-row">
            <span className="sun-label"><SparklesIcon size={14} /> Golden hour</span>
            <span>{sun.goldenStart ? clockTime(sun.goldenStart, timezone) : '–'}</span>
          </div>
          <div className="sun-row">
            <span className="sun-label"><ClockIcon size={14} /> Day length</span>
            <span>{dayLength(sun.dayLengthMin)}</span>
          </div>
        </>
      )}

      {/* Near the poles the sun can stay down or up for the whole day. */}
      {sun.kind === 'polarNight' && <div className="sun-note">The sun stays below the horizon today.</div>}
      {sun.kind === 'midnightSun' && <div className="sun-note">The sun stays above the horizon today.</div>}

      {/* The moon is always shown. */}
      <div className="sun-row">
        <span>{moon.emoji} {moon.name}</span>
        <span>{moon.illumination}% lit</span>
      </div>
    </aside>
  )
}

export default SunMoonCard // lets Dashboard import it