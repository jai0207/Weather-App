import type { HourlyForecast, WeatherResponse } from '../api/types' // the contract types
import { countryName } from './country'                              // "IN" -> "India"

// Rounds to a whole number: 22.5 -> 23 (the real data is untouched, only the display is rounded).
export const whole = (n: number): number => Math.round(n)

// Rounds to one decimal: 0.64 -> 0.6 (used for the UV index).
export const oneDecimal = (n: number): number => Math.round(n * 10) / 10

// Turns "2026-12-06T14:00:00+05:30" into "2 PM". We read the hour straight from the text,
// because that hour is already the city's own local time (no time zone maths needed).
export function hourLabel(time: string): string {
  const match = /T(\d{2}):/.exec(time)                   // find the two digits after the "T"
  if (!match) return ''                                  // unexpected format: show nothing
  const h = Number(match[1])                             // 0 to 23
  const suffix = h >= 12 ? 'PM' : 'AM'                   // before noon = AM
  return `${h % 12 === 0 ? 12 : h % 12} ${suffix}`       // 0 -> "12 AM", 13 -> "1 PM"
}

// Picks the next six hours from "now" onwards. Works even if the list starts at midnight.
export function nextHours(weather: WeatherResponse): HourlyForecast[] {
  const nowHour = weather.current.time.slice(0, 13)      // "2026-12-06T14" = date and hour of right now
  const upcoming = weather.hourly.filter((h) => h.time.slice(0, 13) >= nowHour) // keep this hour and later
  return (upcoming.length > 0 ? upcoming : weather.hourly).slice(0, 6) // fall back to the start of the list
}

// Builds "Shanghai, China"; with no country just the name; with no name at all, the coordinates.
export function placeLabel(location: WeatherResponse['location']): string {
  const place = [location.name, countryName(location.country)].filter(Boolean).join(', ')
  return place || `${location.lat}, ${location.lon}`
}