import { describe, expect, it } from 'vitest'                       // test tools
import { forecastDaysFor, packList, statusText, tripLength, tripStatus } from './tripInfo' // functions under test

// Builds a forecast day with only what the rules read.
const day = (over: Partial<{ tempMax: number; tempMin: number; precip: number; wind: number; code: string }> = {}) =>
  ({
    tempMax: over.tempMax ?? 20,
    tempMin: over.tempMin ?? 18,
    precipProbability: over.precip ?? 0,
    windSpeed: over.wind ?? 5,
    condition: { code: over.code ?? 'cloudy', label: '', isDay: true }
  }) as Parameters<typeof packList>[0][number]

describe('tripStatus', () => {
  it('counts days until the start', () => {
    expect(tripStatus('2026-12-20', '2026-12-25', '2026-12-10')).toEqual({ kind: 'upcoming', days: 10 })
  })

  it('knows the first day of the trip', () => {
    expect(tripStatus('2026-12-10', '2026-12-12', '2026-12-10')).toEqual({ kind: 'active', day: 1, total: 3 })
  })

  it('knows the last day of the trip', () => {
    expect(tripStatus('2026-12-10', '2026-12-12', '2026-12-12')).toEqual({ kind: 'active', day: 3, total: 3 })
  })

  it('knows when a trip is over', () => {
    expect(tripStatus('2026-12-01', '2026-12-05', '2026-12-10')).toEqual({ kind: 'ended' })
  })
})

describe('statusText and tripLength', () => {
  it('writes the words', () => {
    expect(statusText({ kind: 'upcoming', days: 1 })).toBe('Tomorrow')
    expect(statusText({ kind: 'upcoming', days: 34 })).toBe('In 34 days')
    expect(statusText({ kind: 'active', day: 2, total: 5 })).toBe('Day 2 of 5')
    expect(statusText({ kind: 'ended' })).toBe('Trip ended')
  })

  it('counts both the first and the last day', () => {
    expect(tripLength('2026-12-10', '2026-12-10')).toBe(1)
    expect(tripLength('2026-12-30', '2027-01-02')).toBe(4)
  })
})

describe('forecastDaysFor', () => {
  it('keeps only the days inside the trip', () => {
    const daily = [{ date: '2026-12-09' }, { date: '2026-12-10' }, { date: '2026-12-11' }, { date: '2026-12-12' }]
    expect(forecastDaysFor(daily, '2026-12-10', '2026-12-11')).toEqual([{ date: '2026-12-10' }, { date: '2026-12-11' }])
  })
})

describe('packList', () => {
  const ids = (days: Parameters<typeof packList>[0]): string[] => packList(days).map((i) => i.id)

  it('gives only the basics without a forecast', () => {
    expect(ids([])).toEqual(['id', 'charger', 'toiletries'])
  })

  it('adds an umbrella for rain', () => {
    expect(ids([day({ precip: 80, code: 'rain' })])).toContain('umbrella')
  })

  it('adds a warm jacket for cold nights', () => {
    expect(ids([day({ tempMin: 3, tempMax: 9 })])).toContain('jacket')
  })

  it('adds sunscreen and water for hot days', () => {
    const result = ids([day({ tempMax: 33, tempMin: 22, code: 'clear' })])
    expect(result).toContain('sunscreen')
    expect(result).toContain('water')
    expect(result).toContain('sunglasses')
  })

  it('adds a windbreaker for strong wind', () => {
    expect(ids([day({ wind: 40 })])).toContain('windbreaker')
  })
})