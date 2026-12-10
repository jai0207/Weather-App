import type { ConditionCode } from '../api/types' // we only need the type, so "import type"

// The look for one weather condition.
interface ConditionTheme {
  day: string    // CSS background used in daytime
  night: string  // CSS background used at night
  icon: string   // an emoji for now; real icons can come later
}

// "Record<ConditionCode, ...>" forces us to define a theme for EVERY condition code.
// If your partner adds a new code later, TypeScript will remind us to add it here.
const themes: Record<ConditionCode, ConditionTheme> = {
  clear:        { day: 'linear-gradient(160deg, #2b7fd6, #7cc4f5)', night: 'linear-gradient(160deg, #0b1633, #28306b)', icon: '☀️' },
  partly_cloudy:{ day: 'linear-gradient(160deg, #3f78a8, #9bbdd6)', night: 'linear-gradient(160deg, #111b33, #36456b)', icon: '⛅' },
  cloudy:       { day: 'linear-gradient(160deg, #5d6f7e, #9aa8b3)', night: 'linear-gradient(160deg, #1a2029, #3a4552)', icon: '☁️' },
  rain:         { day: 'linear-gradient(160deg, #34495e, #5f7f96)', night: 'linear-gradient(160deg, #0f1822, #2c4052)', icon: '🌧️' },
  thunderstorm: { day: 'linear-gradient(160deg, #1d2b36, #4a6572)', night: 'linear-gradient(160deg, #080d12, #26343f)', icon: '⛈️' },
  snow:         { day: 'linear-gradient(160deg, #8ea9c1, #dce8f2)', night: 'linear-gradient(160deg, #2a3a4e, #61778f)', icon: '❄️' },
  fog:          { day: 'linear-gradient(160deg, #7b8a8a, #b9c4c2)', night: 'linear-gradient(160deg, #222b2b, #4b5a59)', icon: '🌁' }
}

// Icons that change at night: a sun at night looks wrong. Other conditions keep their day icon.
const NIGHT_ICONS: Partial<Record<ConditionCode, string>> = {
  clear: '🌙',         // clear night sky
  partly_cloudy: '☁️'  // the sun half behind a cloud makes no sense at night
}

// Returns the background and icon for a condition, choosing day or night.
export function getTheme(code: ConditionCode, isDay: boolean): { background: string; icon: string } {
  const theme = themes[code]                                   // look up the theme by condition code
  return {
    background: isDay ? theme.day : theme.night,               // pick day or night gradient
    icon: isDay ? theme.icon : (NIGHT_ICONS[code] ?? theme.icon) // pick day or night icon
  }
}