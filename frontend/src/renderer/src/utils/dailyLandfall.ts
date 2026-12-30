import { countryName } from './country'
import { bigCities, distanceKm, nearestCity, worldCities, type WorldCity } from './worldCities'

export const MAX_GUESSES = 5
export const WIN_KM = 150
export const MASTER_TIMER_SECONDS = 180

export type DailyLevel = 'easy' | 'medium' | 'hard'
export type CardEdition = 'boarding_pass' | 'observatory' | 'heritage' | 'parallel'
export type CardRarity = 'ultra' | 'diamond' | 'platinum' | 'gold' | 'silver'
export type StreakMode = 'gentle' | 'strict'

export interface LevelConfig {
  id: DailyLevel
  label: string
  icon: string
  maxGuesses: number
  winKm: number
  timeLimitSeconds?: number
  rewardSummary: string
  description: string
  rarities: CardRarity[]
}

export const LEVEL_ORDER: DailyLevel[] = ['easy', 'medium', 'hard']

export const LEVEL_CONFIG: Record<DailyLevel, LevelConfig> = {
  easy: {
    id: 'easy',
    label: 'Explorer',
    icon: '🧭',
    maxGuesses: 4,
    winKm: 350,
    rewardSummary: '1: Gold · 2–3: Silver · 4: Streak',
    description: 'Iconic global megacities · 350 km ring',
    rarities: ['silver', 'gold']
  },
  medium: {
    id: 'medium',
    label: 'Navigator',
    icon: '🗺️',
    maxGuesses: 4,
    winKm: 200,
    rewardSummary: '1: Ultra · 2: Platinum · 3–4: Streak',
    description: 'Balanced major cities · 200 km ring',
    rarities: ['platinum', 'ultra']
  },
  hard: {
    id: 'hard',
    label: 'Master',
    icon: '👑',
    maxGuesses: 3,
    winKm: 150,
    timeLimitSeconds: MASTER_TIMER_SECONDS,
    rewardSummary: '1: Ultra · 2: Platinum · 3: Streak',
    description: 'All 1M+ world cities · 150 km · 3:00 timer',
    rarities: ['platinum', 'ultra']
  }
}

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
  level?: DailyLevel
  maxGuesses?: number
  gold: boolean
  guessesUsed: number
  bestKm: number
  photoUrl?: string
  nativeTitle?: string
  fact?: string
  note?: string
}

// Caps cities per country so giant countries don't dominate Easy and Medium pools.
function buildBalancedPool(minPop: number, maxPerCountry: number): WorldCity[] {
  const counts = new Map<string, number>()
  const out: WorldCity[] = []
  for (const city of worldCities) {
    if (city.population < minPop) continue
    const used = counts.get(city.country) ?? 0
    if (used >= maxPerCountry) continue
    counts.set(city.country, used + 1)
    out.push(city)
  }
  return out
}

export const LEVEL_POOLS: Record<DailyLevel, WorldCity[]> = {
  easy: buildBalancedPool(4_000_000, 3),
  medium: buildBalancedPool(2_000_000, 4),
  hard: bigCities
}

// Local calendar date as "YYYY-MM-DD".
export function todayKey(date: Date = new Date()): string {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

// Deterministic hash so every player gets the exact same mystery city on a given day and level.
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

export function pickDailyTargetForLevel(dateKey: string, level: DailyLevel): WorldCity {
  const pool = LEVEL_POOLS[level]
  if (pool.length === 0) return worldCities[0]
  // Keep hard's exact seed so existing dates stay consistent with previous puzzles.
  const seed = level === 'hard' ? `landfall:${dateKey}` : `landfall:${level}:${dateKey}`
  return pool[hashString(seed) % pool.length]
}

export function hemisphereLabel(lat: number, lng: number): string {
  const ns = lat >= 0 ? 'Northern' : 'Southern'
  const ew = lng >= 0 ? 'Eastern' : 'Western'
  return `${ns} · ${ew}`
}

const REGION_BY_COUNTRY: Record<string, string> = {
  // East Asia
  CN: 'East Asia', JP: 'East Asia', KR: 'East Asia', KP: 'East Asia', TW: 'East Asia', HK: 'East Asia', MO: 'East Asia', MN: 'East Asia',
  // South Asia
  IN: 'South Asia', PK: 'South Asia', BD: 'South Asia', LK: 'South Asia', NP: 'South Asia', AF: 'South Asia',
  // Southeast Asia
  ID: 'Southeast Asia', TH: 'Southeast Asia', VN: 'Southeast Asia', PH: 'Southeast Asia', MY: 'Southeast Asia', SG: 'Southeast Asia', MM: 'Southeast Asia', KH: 'Southeast Asia', LA: 'Southeast Asia',
  // Middle East & Central Asia
  AE: 'Middle East', SA: 'Middle East', IR: 'Middle East', IQ: 'Middle East', TR: 'Middle East', IL: 'Middle East', JO: 'Middle East', KW: 'Middle East', QA: 'Middle East', OM: 'Middle East', YE: 'Middle East', SY: 'Middle East', LB: 'Middle East',
  KZ: 'Central Asia', UZ: 'Central Asia', TM: 'Central Asia', KG: 'Central Asia', TJ: 'Central Asia', AZ: 'Caucasus', GE: 'Caucasus', AM: 'Caucasus',
  // Europe
  GB: 'Europe', FR: 'Europe', DE: 'Europe', IT: 'Europe', ES: 'Europe', PT: 'Europe', NL: 'Europe', BE: 'Europe', CH: 'Europe', AT: 'Europe', PL: 'Europe', CZ: 'Europe', HU: 'Europe', RO: 'Europe', BG: 'Europe', GR: 'Europe', SE: 'Europe', NO: 'Europe', FI: 'Europe', DK: 'Europe', IE: 'Europe', UA: 'Europe', BY: 'Europe', RS: 'Europe', HR: 'Europe', SK: 'Europe', IS: 'Europe',
  // Africa
  EG: 'Africa', NG: 'Africa', ZA: 'Africa', KE: 'Africa', ET: 'Africa', GH: 'Africa', TZ: 'Africa', CD: 'Africa', CG: 'Africa', AO: 'Africa', DZ: 'Africa', MA: 'Africa', TN: 'Africa', SD: 'Africa', UG: 'Africa', CM: 'Africa', CI: 'Africa', SN: 'Africa', MZ: 'Africa', ZW: 'Africa', ZM: 'Africa', MG: 'Africa', ML: 'Africa', BF: 'Africa', GN: 'Africa', LY: 'Africa', SO: 'Africa',
  // North & Central America
  US: 'North America', CA: 'North America', MX: 'North America', GT: 'Central America', HN: 'Central America', SV: 'Central America', NI: 'Central America', CR: 'Central America', PA: 'Central America', CU: 'Caribbean', DO: 'Caribbean', HT: 'Caribbean', PR: 'Caribbean', JM: 'Caribbean',
  // South America
  BR: 'South America', AR: 'South America', CO: 'South America', PE: 'South America', CL: 'South America', VE: 'South America', EC: 'South America', BO: 'South America', PY: 'South America', UY: 'South America',
  // Oceania
  AU: 'Oceania', NZ: 'Oceania', PG: 'Oceania'
}

// Human-friendly continent/region clue for miss #1 (much fairer than "Northern · Eastern").
export function regionLabel(countryCode: string, lat: number, lng: number): string {
  const code = countryCode.toUpperCase()
  if (code === 'RU') return lng >= 60 ? 'North Asia' : 'Europe'
  const mapped = REGION_BY_COUNTRY[code]
  if (mapped) return mapped
  if (lat >= 15 && lng <= -30) return 'North America'
  if (lat < 15 && lng <= -30) return 'South America'
  if (lat >= 35 && lng > -30 && lng < 40) return 'Europe'
  if (lat < 35 && lng > -25 && lng < 55) return 'Africa'
  if (lat < -10 && lng >= 110) return 'Oceania'
  return 'Asia'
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

// Divided card system by difficulty level (returns null when win awards streak only):
//   Easy (Explorer, 4 guesses):    1 Gold, 2–3 Silver, 4 Streak only
//   Medium (Navigator, 4 guesses): 1 Ultra Rare, 2 Platinum, 3–4 Streak only
//   Hard (Master, 3 guesses):      1 Ultra Rare, 2 Platinum, 3 Streak only
export function chooseCardRarity(guessesUsed: number, level: DailyLevel = 'hard'): CardRarity | null {
  if (level === 'easy') {
    if (guessesUsed <= 1) return 'gold'
    if (guessesUsed <= 3) return 'silver'
    return null
  }
  if (guessesUsed <= 1) return 'ultra'
  if (guessesUsed === 2) return 'platinum'
  return null
}

export function cardLevelOf(card: Pick<SpecialCard, 'level'>): DailyLevel {
  return card.level ?? 'hard'
}

export function cardRarityOf(card: Pick<SpecialCard, 'rarity' | 'guessesUsed' | 'level'>): CardRarity {
  if (card.rarity) return card.rarity
  return chooseCardRarity(card.guessesUsed, cardLevelOf(card)) ?? 'silver'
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

export function proximityEmoji(km: number, winKm = WIN_KM): string {
  if (km <= winKm) return '🟩'
  if (km <= 1000) return '🟨'
  if (km <= 3500) return '🟧'
  return '🟥'
}

export function buildShareGrid(
  dateKey: string,
  guesses: DailyGuess[],
  won: boolean,
  options?: { level?: DailyLevel; maxGuesses?: number; winKm?: number }
): string {
  const level = options?.level
  const maxG = options?.maxGuesses ?? (level ? LEVEL_CONFIG[level].maxGuesses : MAX_GUESSES)
  const winKm = options?.winKm ?? (level ? LEVEL_CONFIG[level].winKm : WIN_KM)
  const score = won ? `${guesses.length}/${maxG}` : `X/${maxG}`
  const tag = level ? ` · ${LEVEL_CONFIG[level].label}` : ''
  const rows = guesses.map(
    (g) => `${proximityEmoji(g.km, winKm)} ${Math.round(g.km).toLocaleString()} km ${g.km <= winKm ? '🎯' : g.arrow}`
  )
  return [`Daily Landfall · ${dateKey}${tag} · ${score}`, ...rows].join('\n')
}

export function formatCountry(code: string): string {
  return countryName(code) ?? code
}
