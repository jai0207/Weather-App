import type { ConditionCode } from '../../api/types' // the fixed list of weather conditions

// The glow color for each condition. "rgba" = red, green, blue, and how see-through it is (0 to 1).
// Record<ConditionCode, ...> forces a color for EVERY condition, so a new code can't be forgotten.
const TINTS: Record<ConditionCode, string> = {
  clear: 'rgba(255, 196, 102, 0.28)',         // warm golden sun glow
  partly_cloudy: 'rgba(138, 190, 240, 0.28)', // airy sky blue
  cloudy: 'rgba(148, 162, 180, 0.28)',        // cool silver mist
  rain: 'rgba(68, 128, 210, 0.4)',            // deep rain blue
  thunderstorm: 'rgba(65, 78, 155, 0.5)',     // electric storm indigo
  snow: 'rgba(198, 224, 250, 0.34)',          // crisp glacial frost
  fog: 'rgba(168, 182, 184, 0.36)'            // soft atmospheric haze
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
        boxShadow: `inset 0 0 240px 80px ${TINTS[code]}`,
        // At night, a second dark layer is added on top of the glow.
        backgroundColor: isDay ? 'transparent' : 'rgba(2, 6, 20, 0.22)'
      }}
    />
  )
}

export default WeatherTint // lets GlobeScreen import it
