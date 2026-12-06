import type { ConditionCode } from '../../api/types' // the fixed list of weather conditions

// The glow color for each condition. "rgba" = red, green, blue, and how see-through it is (0 to 1).
// Record<ConditionCode, ...> forces a color for EVERY condition, so a new code can't be forgotten.
const TINTS: Record<ConditionCode, string> = {
  clear: 'rgba(255, 190, 90, 0.35)',         // warm sunny glow
  partly_cloudy: 'rgba(150, 190, 230, 0.30)', // light sky blue
  cloudy: 'rgba(140, 150, 165, 0.35)',        // flat grey
  rain: 'rgba(60, 110, 190, 0.45)',           // cool blue
  thunderstorm: 'rgba(40, 50, 110, 0.55)',    // dark stormy indigo
  snow: 'rgba(200, 220, 245, 0.40)',          // icy white-blue
  fog: 'rgba(170, 180, 180, 0.45)'            // milky grey
}

// What the tint needs to know.
interface WeatherTintProps {
  code: ConditionCode  // which weather it is
  isDay: boolean       // night makes the glow darker
}

function WeatherTint({ code, isDay }: WeatherTintProps): React.JSX.Element {
  return (
    <div
      className="weather-tint"
      style={{
        // An inset shadow paints a glow INSIDE the edges of the screen and leaves the middle clear.
        boxShadow: `inset 0 0 220px 70px ${TINTS[code]}`,
        // At night, a second dark layer is added on top of the glow.
        backgroundColor: isDay ? 'transparent' : 'rgba(0, 0, 20, 0.18)'
      }}
    />
  )
}

export default WeatherTint // lets GlobeScreen import it