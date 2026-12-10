import type { DailyForecast } from '../api/types'          // the contract type of one forecast day

// The parts of a forecast day the scoring reads (temperatures in °C, wind in km/h).
export type ScoreDay = Pick<DailyForecast, 'date' | 'tempMax' | 'tempMin' | 'precipProbability' | 'windSpeed' | 'condition'>

export type Mood = 'sunny' | 'mild' | 'snow'               // what the user is looking for

// The choices shown as buttons.
export const MOODS: { id: Mood; label: string }[] = [
  { id: 'sunny', label: '☀️ Warm and sunny' },
  { id: 'mild', label: '🚶 Mild for walking' },
  { id: 'snow', label: '❄️ Cold and snowy' }
]

const clamp = (n: number): number => Math.min(100, Math.max(0, n)) // keeps a score between 0 and 100

// A score from 0 (bad) to 100 (perfect) for one day.
export function scoreDay(day: ScoreDay, mood: Mood): number {
  let s = 100                                              // start perfect, then subtract
  const code = day.condition.code                          // clear, rain, snow, ...

  if (mood === 'snow') {
    s -= Math.max(0, day.tempMax) * 4                      // every degree above freezing costs points
    if (code !== 'snow') s -= 25                           // we want real snow
    if (code === 'thunderstorm') s -= 30                   // never a storm
    if (day.windSpeed > 40) s -= (day.windSpeed - 40) * 0.8 // very windy is unpleasant
    return Math.round(clamp(s))
  }

  const target = mood === 'sunny' ? 30 : 22                // the temperature we hope for
  s -= Math.abs(day.tempMax - target) * 3                  // distance from the target
  s -= day.precipProbability * 0.5                         // chance of rain
  if (day.windSpeed > 25) s -= (day.windSpeed - 25) * 0.8  // strong wind
  if (code === 'thunderstorm') s -= 35                     // stormy
  else if (code === 'snow') s -= 30                        // snowy
  else if (code === 'rain') s -= 20                        // rainy
  else if (code === 'fog') s -= 10                         // foggy
  else if (code === 'cloudy') s -= 5                       // grey
  return Math.round(clamp(s))
}

// The best day in a forecast (the earlier day wins a tie), or null when there are no days.
export function bestDay(days: ScoreDay[], mood: Mood): { day: ScoreDay; score: number } | null {
  let best: { day: ScoreDay; score: number } | null = null
  for (const day of days) {
    const score = scoreDay(day, mood)                      // score this day
    if (best === null || score > best.score) best = { day, score }
  }
  return best
}

// One place with its forecast.
export interface RankInput<P> {
  place: P                                                 // anything the caller wants back (name, position...)
  days: ScoreDay[]                                         // its forecast days
}

// One place with its best day.
export interface Ranked<P> {
  place: P
  day: ScoreDay
  score: number
}

// Puts the places in order, best first. Places without forecast days are left out.
export function rankPlaces<P>(items: RankInput<P>[], mood: Mood): Ranked<P>[] {
  const ranked: Ranked<P>[] = []
  for (const item of items) {
    const best = bestDay(item.days, mood)                  // this place's best day
    if (best) ranked.push({ place: item.place, day: best.day, score: best.score })
  }
  return ranked.sort((a, b) => b.score - a.score)          // highest score first (the sort is stable)
}