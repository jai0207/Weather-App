import { countryName } from './country'
import { bigCities, distanceKm, nearestCity, worldCities, type WorldCity } from './worldCities'

export const MAX_GUESSES = 5
export const WIN_KM = 150

export type CardEdition = 'boarding_pass' | 'observatory' | 'heritage' | 'parallel'
export type CardRarity = 'ultra' | 'diamond' | 'platinum' | 'gold' | 'silver'
export type StreakMode = 'gentle' | 'strict'

export interface DailyGuess {
  name: string
  country: string
  lat: number
  lon: number
  km: number
  arrow: string
  bearing?: number
}

export interface SpecialCard {
  id: string
  dateKey: string
  city: string
  country: string
  countryLabel: string
  lat: number
  lon: number
  population: number
  edition: CardEdition
  rarity?: CardRarity
  gold: boolean
  guessesUsed: number
  bestKm: number
  photoUrl?: string
  nativeTitle?: string
  fact?: string
  note?: string
}

// Local calendar date as "YYYY-MM-DD".
export function todayKey(date: Date = new Date()): string {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

// Deterministic hash so every player gets the exact same mystery city on a given day.
function hashString(input: string): number {
  let h = 2166136261
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return h >>> 0
}

export function pickDailyTarget(dateKey: string, pool: WorldCity[] = bigCities): WorldCity {
  if (pool.length === 0) return worldCities[0]
  return pool[hashString(`landfall:${dateKey}`) % pool.length]
}

export function hemisphereLabel(lat: number, lng: number): string {
  const ns = lat >= 0 ? 'Northern' : 'Southern'
  const ew = lng >= 0 ? 'Eastern' : 'Western'
  return `${ns} · ${ew}`
}

export function populationBand(population: number): string {
  if (population >= 10_000_000) return '10M+ megacity'
  if (population >= 3_000_000) return '3M–10M metropolis'
  return '1M–3M city'
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

// Hides the city name, multi-word parts, and country name so early clues stay fair.
export function maskClueText(text: string, cityName: string, countryLabel?: string): string {
  let out = text
  const tokens = [cityName, countryLabel ?? '', ...cityName.split(/[\s-]+/).filter((w) => w.length >= 4)]
    .map((s) => s.trim())
    .filter(Boolean)
    .sort((a, b) => b.length - a.length)

  for (const token of tokens) {
    out = out.replace(new RegExp(`\\b${escapeRegex(token)}\\b`, 'gi'), '••••')
  }
  return out
}

// Finds a prominent city on nearly the same latitude far away from the target.
export function findLatitudeTwin(target: WorldCity, pool: WorldCity[] = bigCities): WorldCity | null {
  let best: WorldCity | null = null
  let bestGap = Infinity
  for (const c of pool) {
    if (c.country === target.country) continue
    let dLng = Math.abs(c.lng - target.lng)
    if (dLng > 180) dLng = 360 - dLng
    if (dLng < 35) continue
    const gap = Math.abs(c.lat - target.lat)
    if (gap < bestGap) {
      bestGap = gap
      best = c
    }
  }
  return best
}

// Finds the nearest city to the exact opposite point on Earth.
export function findAntipodeSummary(
  target: { lat: number; lon: number },
  pool: WorldCity[] = worldCities
): { city: WorldCity; kmFromExact: number } {
  const antiLat = -target.lat
  const antiLon = target.lon > 0 ? target.lon - 180 : target.lon + 180
  const city = nearestCity(antiLat, antiLon, pool)
  return { city, kmFromExact: Math.round(distanceKm(antiLat, antiLon, city.lat, city.lng)) }
}

// Assigns one of the 4 collectible Special Card archetypes.
export function chooseCardEdition(
  city: WorldCity,
  guessesUsed: number,
  bestKm: number,
  dateKey: string
): { edition: CardEdition; gold: boolean } {
  const gold = guessesUsed <= 3 || bestKm <= 80
  if (Math.abs(city.lat) >= 42) return { edition: 'observatory', gold }
  if (guessesUsed <= 2) return { edition: 'boarding_pass', gold }
  const roll = hashString(`card:${dateKey}:${city.name}`) % 4
  const order: CardEdition[] = ['heritage', 'parallel', 'boarding_pass', 'observatory']
  return { edition: order[roll], gold }
}

// 1/5 = Ultra Rare, 2/5 = Diamond, 3/5 = Platinum, 4/5 = Gold, 5/5 = Silver.
export function chooseCardRarity(guessesUsed: number): CardRarity {
  if (guessesUsed <= 1) return 'ultra'
  if (guessesUsed === 2) return 'diamond'
  if (guessesUsed === 3) return 'platinum'
  if (guessesUsed === 4) return 'gold'
  return 'silver'
}

export function cardRarityOf(card: Pick<SpecialCard, 'rarity' | 'guessesUsed'>): CardRarity {
  if (card.rarity) return card.rarity
  return chooseCardRarity(card.guessesUsed)
}

// Previous local calendar day ("YYYY-MM-DD") from a dateKey.
export function previousDayKey(dateKey: string): string {
  const [y, m, d] = dateKey.split('-').map(Number)
  const dt = new Date(y, (m || 1) - 1, (d || 1) - 1)
  return todayKey(dt)
}

// Computes displayed current streak given streak mode ("gentle" rests, "strict" resets if a day was missed).
export function effectiveStreak(
  lastSolvedDate: string | null,
  nowKey: string,
  currentStreak: number,
  mode: StreakMode
): number {
  if (!lastSolvedDate || currentStreak <= 0) return 0
  if (mode === 'gentle') return currentStreak
  if (lastSolvedDate === nowKey || lastSolvedDate === previousDayKey(nowKey)) return currentStreak
  return 0
}

// Computes the updated streak when winning today's puzzle.
export function nextStreakOnWin(
  lastSolvedDate: string | null,
  nowKey: string,
  currentStreak: number,
  mode: StreakMode
): number {
  if (lastSolvedDate === nowKey) return currentStreak
  if (mode === 'gentle') return currentStreak + 1
  if (lastSolvedDate === previousDayKey(nowKey)) return currentStreak + 1
  return 1
}

export function rarityMeta(rarity: CardRarity): { label: string; icon: string } {
  switch (rarity) {
    case 'ultra':
      return { label: 'Ultra Rare', icon: '⚡' }
    case 'diamond':
      return { label: 'Diamond', icon: '💎' }
    case 'platinum':
      return { label: 'Platinum', icon: '🪙' }
    case 'gold':
      return { label: 'Gold', icon: '🥇' }
    case 'silver':
      return { label: 'Silver', icon: '🥈' }
  }
}

export function flightTimeText(km: number): string {
  const totalMin = Math.max(25, Math.round((km / 860) * 60))
  const h = Math.floor(totalMin / 60)
  const m = totalMin % 60
  return h > 0 ? `${h}h ${m}m` : `${m}m`
}

export function cardEditionMeta(edition: CardEdition): { title: string; badge: string } {
  switch (edition) {
    case 'boarding_pass':
      return { title: 'Expedition Boarding Pass', badge: '🎫 Flight Edition' }
    case 'observatory':
      return { title: 'Celestial Observatory', badge: '🔭 Sky Edition' }
    case 'heritage':
      return { title: 'Heritage & Origin', badge: '📜 Origin Edition' }
    case 'parallel':
      return { title: 'Parallel Horizons', badge: '🪞 Twin Edition' }
  }
}

export function proximityEmoji(km: number): string {
  if (km <= WIN_KM) return '🟩'
  if (km <= 1000) return '🟨'
  if (km <= 3500) return '🟧'
  return '🟥'
}

export function buildShareGrid(dateKey: string, guesses: DailyGuess[], won: boolean): string {
  const score = won ? `${guesses.length}/${MAX_GUESSES}` : `X/${MAX_GUESSES}`
  const rows = guesses.map(
    (g) => `${proximityEmoji(g.km)} ${Math.round(g.km).toLocaleString()} km ${g.km <= WIN_KM ? '🎯' : g.arrow}`
  )
  return [`Daily Landfall · ${dateKey} · ${score}`, ...rows].join('\n')
}

export function formatCountry(code: string): string {
  return countryName(code) ?? code
}
