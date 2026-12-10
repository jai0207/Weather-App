import { describe, expect, it } from 'vitest'                // test tools
import { bestDay, rankPlaces, scoreDay, type ScoreDay } from './bestDestination' // functions under test

// Builds a forecast day with only what the scoring reads.
const day = (over: Partial<{ date: string; max: number; precip: number; wind: number; code: string }> = {}): ScoreDay =>
  ({
    date: over.date ?? '2026-12-10',
    tempMax: over.max ?? 30,
    tempMin: 20,
    precipProbability: over.precip ?? 0,
    windSpeed: over.wind ?? 5,
    condition: { code: over.code ?? 'clear', label: '', isDay: true }
  }) as ScoreDay

describe('scoreDay', () => {
  it('gives a perfect score for a perfect sunny day', () => {
    expect(scoreDay(day(), 'sunny')).toBe(100)
  })

  it('punishes rain and storms', () => {
    expect(scoreDay(day({ precip: 80, code: 'rain' }), 'sunny')).toBeLessThan(scoreDay(day(), 'sunny'))
    expect(scoreDay(day({ code: 'thunderstorm' }), 'sunny')).toBeLessThan(70)
  })

  it('prefers 22 degrees in the mild mood', () => {
    expect(scoreDay(day({ max: 22, code: 'partly_cloudy' }), 'mild')).toBeGreaterThan(scoreDay(day({ max: 35 }), 'mild'))
  })

  it('likes cold snow in the snow mood and dislikes heat', () => {
    expect(scoreDay(day({ max: -3, code: 'snow' }), 'snow')).toBe(100)
    expect(scoreDay(day({ max: 30 }), 'snow')).toBe(0)
  })

  it('never leaves the 0 to 100 range', () => {
    expect(scoreDay(day({ max: 60, precip: 100, wind: 120, code: 'thunderstorm' }), 'sunny')).toBe(0)
  })
})

describe('bestDay and rankPlaces', () => {
  it('finds the best day and keeps the earlier one on a tie', () => {
    const days = [day({ date: 'a', max: 20 }), day({ date: 'b', max: 30 }), day({ date: 'c', max: 30 })]
    expect(bestDay(days, 'sunny')?.day.date).toBe('b')
  })

  it('returns null without days', () => {
    expect(bestDay([], 'sunny')).toBeNull()
  })

  it('orders places best first and skips places without a forecast', () => {
    const ranked = rankPlaces(
      [
        { place: 'cold', days: [day({ max: 5 })] },
        { place: 'none', days: [] },
        { place: 'warm', days: [day({ max: 30 })] }
      ],
      'sunny'
    )
    expect(ranked.map((r) => r.place)).toEqual(['warm', 'cold'])
  })
})