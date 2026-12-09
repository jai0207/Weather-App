import type { WeatherResponse } from '../../api/types'  // the contract type
import { hourLabel } from '../../utils/weatherView'     // "4 PM" style labels

export type Code = WeatherResponse['current']['condition']['code'] // weather codes
export type Hour = WeatherResponse['hourly'][number]              // one hourly entry

// One line for each kind of weather
const LINES: Record<Code, string> = {
  clear: 'Sunny! Grab some water.',                     // clear
  partly_cloudy: 'Nice day for a walk.',                // some clouds
  cloudy: 'Bit grey today.',                            // overcast
  rain: "Don't forget your umbrella!",                  // rain
  thunderstorm: 'Eep! Stay indoors.',                   // storm
  snow: 'Brrr, bundle up!',                             // snow
  fog: 'Hard to see, go slow.'                          // fog
}

// A clear night gets its own line
export function buddyLine(code: Code, isDay: boolean): string {
  if (code === 'clear' && !isDay) return 'Clear night. Look up at the sky!'
  return LINES[code]
}

// Lower score is nicer: little rain and close to 22°C (the data is metric)
const score = (h: Hour): number => h.precipProbability + Math.abs(h.temperature - 22) * 3

// Picks the nicest of the coming hours
export function bestTimeLine(hours: Hour[]): string {
  // Storm hours are never recommended
  const safe = hours.filter((h) => h.condition.code !== 'thunderstorm')
  if (safe.length === 0) return 'No good time to go out soon.'
  const best = safe.reduce((a, b) => (score(b) < score(a) ? b : a)) // keep the lowest score
  const when = best === hours[0] ? 'right now' : `around ${hourLabel(best.time)}`
  return `Best time to go out: ${when} (${Math.round(best.precipProbability)}% rain).`
}