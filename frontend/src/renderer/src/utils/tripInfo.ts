import type { DailyForecast } from '../api/types'      // the contract type of one forecast day

const DAY_MS = 86_400_000                               // milliseconds in one day

// Today's date as "YYYY-MM-DD" in the computer's own time zone.
export function todayString(now: Date = new Date()): string {
  const y = now.getFullYear()                           // year
  const m = String(now.getMonth() + 1).padStart(2, '0') // month, 01 to 12
  const d = String(now.getDate()).padStart(2, '0')      // day of the month
  return `${y}-${m}-${d}`
}

// A date as a whole day number, so two dates can be subtracted.
export function dayNumber(date: string): number {
  const [y, m, d] = date.slice(0, 10).split('-').map(Number) // year, month, day
  return Math.round(Date.UTC(y, m - 1, d) / DAY_MS)          // days since 1970
}

// How many days a trip lasts, counting the first and the last day.
export function tripLength(start: string, end: string): number {
  return dayNumber(end) - dayNumber(start) + 1
}

// Where a trip stands compared with today.
export type TripStatus =
  | { kind: 'upcoming'; days: number }                  // starts in this many days
  | { kind: 'active'; day: number; total: number }      // today is day "day" of "total"
  | { kind: 'ended' }                                   // already over

export function tripStatus(start: string, end: string, today: string): TripStatus {
  const toStart = dayNumber(start) - dayNumber(today)   // days until the first day
  if (toStart > 0) return { kind: 'upcoming', days: toStart }
  if (dayNumber(end) < dayNumber(today)) return { kind: 'ended' }
  return { kind: 'active', day: -toStart + 1, total: tripLength(start, end) }
}

// The words shown next to the trip.
export function statusText(status: TripStatus): string {
  if (status.kind === 'ended') return 'Trip ended'
  if (status.kind === 'active') return `Day ${status.day} of ${status.total}`
  return status.days === 1 ? 'Tomorrow' : `In ${status.days} days`
}

// The forecast days that fall inside the trip.
export function forecastDaysFor<T extends { date: string }>(daily: T[], start: string, end: string): T[] {
  return daily.filter((d) => d.date >= start && d.date <= end) // ISO dates compare correctly as text
}

// What one pack list item looks like.
export interface PackItem {
  id: string      // stable id, used for the ticks
  label: string   // text shown to the user
}

// The parts of a forecast day the pack rules read.
type ForecastDay = Pick<DailyForecast, 'tempMax' | 'tempMin' | 'precipProbability' | 'windSpeed' | 'condition'>

// Items every trip needs.
const BASE: PackItem[] = [
  { id: 'id', label: 'Passport or ID' },
  { id: 'charger', label: 'Phone and charger' },
  { id: 'toiletries', label: 'Toiletries' }
]

// Builds the pack list from the trip's forecast (temperatures are in °C, wind in km/h).
export function packList(days: ForecastDay[]): PackItem[] {
  const items = [...BASE]                                // start with the basics
  if (days.length === 0) return items                    // no forecast yet: only the basics

  const maxT = Math.max(...days.map((d) => d.tempMax))   // warmest high of the trip
  const minT = Math.min(...days.map((d) => d.tempMin))   // coldest low of the trip
  const wet = days.some((d) => d.precipProbability >= 50 || d.condition.code === 'rain' || d.condition.code === 'thunderstorm')
  const snowy = days.some((d) => d.condition.code === 'snow')
  const windy = days.some((d) => d.windSpeed >= 30)
  const sunny = days.some((d) => d.condition.code === 'clear')

  if (wet) items.push({ id: 'umbrella', label: 'Umbrella or rain jacket' })
  if (snowy) items.push({ id: 'snow', label: 'Gloves, hat and snow boots' })
  if (minT < 10) items.push({ id: 'jacket', label: 'Warm jacket' })
  else if (minT < 16) items.push({ id: 'layer', label: 'A light jacket or sweater' })
  if (maxT >= 28) {
    items.push({ id: 'sunscreen', label: 'Sunscreen' })
    items.push({ id: 'water', label: 'Water bottle' })
    items.push({ id: 'light', label: 'Light, breathable clothes' })
  }
  if (sunny) items.push({ id: 'sunglasses', label: 'Sunglasses' })
  if (windy) items.push({ id: 'windbreaker', label: 'Windbreaker' })
  return items
}