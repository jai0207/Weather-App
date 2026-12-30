import { describe, expect, it } from 'vitest'
import {
  buildShareGrid,
  chooseCardEdition,
  chooseCardRarity,
  effectiveStreak,
  findLatitudeTwin,
  hemisphereLabel,
  maskClueText,
  nextStreakOnWin,
  pickDailyTarget,
  regionLabel
} from './dailyLandfall'

describe('pickDailyTarget', () => {
  const sample = [
    { name: 'Tokyo', country: 'JP', lat: 35.68, lng: 139.69, population: 37_000_000 },
    { name: 'Lisbon', country: 'PT', lat: 38.72, lng: -9.14, population: 2_900_000 },
    { name: 'Bogota', country: 'CO', lat: 4.71, lng: -74.07, population: 11_000_000 }
  ]

  it('picks the exact same city deterministically for a date', () => {
    const a = pickDailyTarget('2026-12-11', sample)
    const b = pickDailyTarget('2026-12-11', sample)
    expect(a.name).toBe(b.name)
  })
})

describe('maskClueText', () => {
  it('hides the city name and country name from Wikipedia text', () => {
    const masked = maskClueText('Kyoto is a historic city in Japan famous for shrines.', 'Kyoto', 'Japan')
    expect(masked).not.toContain('Kyoto')
    expect(masked).not.toContain('Japan')
    expect(masked).toContain('••••')
  })
})

describe('hemisphereLabel and findLatitudeTwin', () => {
  it('maps country codes to human-friendly regions', () => {
    expect(regionLabel('JP', 35.6, 139.7)).toBe('East Asia')
    expect(regionLabel('FR', 48.8, 2.3)).toBe('Europe')
    expect(regionLabel('BR', -23.5, -46.6)).toBe('South America')
    expect(regionLabel('IN', 19.0, 72.8)).toBe('South Asia')
  })

  it('formats hemispheres cleanly', () => {
    expect(hemisphereLabel(35.6, 139.7)).toBe('Northern · Eastern')
    expect(hemisphereLabel(-33.8, -70.6)).toBe('Southern · Western')
  })

  it('picks a distant city on a matching latitude', () => {
    const target = { name: 'Toronto', country: 'CA', lat: 43.65, lng: -79.38, population: 6_000_000 }
    const pool = [
      target,
      { name: 'Montreal', country: 'CA', lat: 45.5, lng: -73.5, population: 4_200_000 },
      { name: 'Florence', country: 'IT', lat: 43.77, lng: 11.25, population: 1_000_000 },
      { name: 'Nairobi', country: 'KE', lat: -1.29, lng: 36.82, population: 5_000_000 }
    ]
    expect(findLatitudeTwin(target, pool)?.name).toBe('Florence')
  })
})

describe('chooseCardRarity, streak modes, and buildShareGrid', () => {
  it('divides card rarity strictly across easy, medium, and hard levels', () => {
    // Easy (Explorer, 4 guesses): 1 Gold, 2-3 Silver, 4 Streak only (null)
    expect(chooseCardRarity(1, 'easy')).toBe('gold')
    expect(chooseCardRarity(2, 'easy')).toBe('silver')
    expect(chooseCardRarity(3, 'easy')).toBe('silver')
    expect(chooseCardRarity(4, 'easy')).toBeNull()
    // Medium (Navigator, 4 guesses): 1 Ultra Rare, 2 Platinum, 3-4 Streak only (null)
    expect(chooseCardRarity(1, 'medium')).toBe('ultra')
    expect(chooseCardRarity(2, 'medium')).toBe('platinum')
    expect(chooseCardRarity(3, 'medium')).toBeNull()
    expect(chooseCardRarity(4, 'medium')).toBeNull()
    // Hard (Master, 3 guesses): 1 Ultra Rare, 2 Platinum, 3 Streak only (null)
    expect(chooseCardRarity(1, 'hard')).toBe('ultra')
    expect(chooseCardRarity(2, 'hard')).toBe('platinum')
    expect(chooseCardRarity(3, 'hard')).toBeNull()
  })

  it('handles gentle vs strict streak modes cleanly', () => {
    expect(effectiveStreak('2026-12-08', '2026-12-11', 5, 'gentle')).toBe(5)
    expect(effectiveStreak('2026-12-08', '2026-12-11', 5, 'strict')).toBe(0)
    expect(effectiveStreak('2026-12-10', '2026-12-11', 5, 'strict')).toBe(5)
    expect(nextStreakOnWin('2026-12-08', '2026-12-11', 5, 'gentle')).toBe(6)
    expect(nextStreakOnWin('2026-12-08', '2026-12-11', 5, 'strict')).toBe(1)
    expect(nextStreakOnWin('2026-12-10', '2026-12-11', 5, 'strict')).toBe(6)
  })

  it('awards observatory edition for high-latitude targets', () => {
    const city = { name: 'Reykjavik', country: 'IS', lat: 64.14, lng: -21.9, population: 200_000 }
    const res = chooseCardEdition(city, 2, 110, '2026-12-11')
    expect(res.edition).toBe('observatory')
  })

  it('builds a shareable grid with closeness blocks', () => {
    const grid = buildShareGrid(
      '2026-12-11',
      [
        { name: 'Paris', country: 'FR', lat: 48.8, lon: 2.3, km: 2400, arrow: '↗ NE' },
        { name: 'Kyoto', country: 'JP', lat: 35.0, lon: 135.7, km: 45, arrow: '↑ N' }
      ],
      true,
      { level: 'medium' }
    )
    expect(grid).toContain('Daily Landfall · 2026-12-11 · Navigator · 2/4')
    expect(grid).toContain('🟧')
    expect(grid).toContain('🟩')
  })
})
