
import type { ConditionCode } from '../api/types' // clear, rain, snow, ...

// Three glow colors (rgba text) for the aurora, one set per weather.
type Tint = [string, string, string]

const DAY: Record<ConditionCode, Tint> = {
  clear: ['rgba(255, 200, 100, 0.42)', 'rgba(124, 196, 255, 0.32)', 'rgba(255, 140, 120, 0.22)'], // warm gold
  partly_cloudy: ['rgba(124, 196, 255, 0.4)', 'rgba(186, 214, 240, 0.3)', 'rgba(52, 211, 153, 0.2)'], // sky blue
  cloudy: ['rgba(148, 163, 184, 0.36)', 'rgba(100, 116, 139, 0.3)', 'rgba(203, 213, 225, 0.2)'], // greys
  rain: ['rgba(59, 130, 246, 0.4)', 'rgba(14, 165, 233, 0.3)', 'rgba(99, 102, 241, 0.22)'], // cool blues
  thunderstorm: ['rgba(124, 58, 237, 0.4)', 'rgba(79, 70, 229, 0.32)', 'rgba(250, 204, 21, 0.14)'], // stormy purple
  snow: ['rgba(186, 230, 253, 0.42)', 'rgba(224, 242, 254, 0.3)', 'rgba(165, 180, 252, 0.22)'], // icy
  fog: ['rgba(148, 163, 184, 0.34)', 'rgba(167, 180, 175, 0.3)', 'rgba(203, 213, 225, 0.2)'] // milky
}

// Clear and partly cloudy nights get deeper colors; other weather looks the same day and night.
const NIGHT: Partial<Record<ConditionCode, Tint>> = {
  clear: ['rgba(99, 102, 241, 0.4)', 'rgba(167, 139, 250, 0.32)', 'rgba(56, 189, 248, 0.2)'],
  partly_cloudy: ['rgba(99, 102, 241, 0.34)', 'rgba(124, 196, 255, 0.26)', 'rgba(167, 139, 250, 0.22)']
}

// The aurora colors for a weather.
export function auroraTint(code: ConditionCode, isDay: boolean): Tint {
  return (!isDay && NIGHT[code]) || DAY[code]
}