import { describe, expect, it } from 'vitest'
import type { WeatherResponse } from '../api/types'
import { hourLabel, nextHours, oneDecimal, placeLabel, whole } from './weatherView'

// Builds just enough weather for nextHours: the time right now, and a list of hourly times.
function weatherAt(now: string, hourTimes: string[]): WeatherResponse {
  return {
    current: { time: now },
    hourly: hourTimes.map((time) => ({ time }))
  } as unknown as WeatherResponse
}

// Makes the 24 hours of one day: "2026-12-06T00:00:00+05:30" ... "2026-12-06T23:00:00+05:30".
function dayOfHours(date: string): string[] {
  return Array.from({ length: 24 }, (_, h) => `${date}T${String(h).padStart(2, '0')}:00:00+05:30`)
}

describe('rounding helpers', () => {
  it('rounds to a whole number', () => {
    expect(whole(22.4)).toBe(22)
    expect(whole(22.5)).toBe(23)
  })

  it('rounds to one decimal', () => {
    expect(oneDecimal(0.64)).toBe(0.6)
    expect(oneDecimal(5)).toBe(5)
  })
})

describe('hourLabel', () => {
  it('writes afternoon and morning hours', () => {
    expect(hourLabel('2026-12-06T14:00:00+05:30')).toBe('2 PM')
    expect(hourLabel('2026-12-06T09:00:00+05:30')).toBe('9 AM')
  })

  it('handles midnight and noon', () => {
    expect(hourLabel('2026-12-06T00:00:00+05:30')).toBe('12 AM')
    expect(hourLabel('2026-12-06T12:00:00+05:30')).toBe('12 PM')
  })

  it('returns an empty text for a time it does not understand', () => {
    expect(hourLabel('not a time')).toBe('')
  })
})

describe('nextHours', () => {
  it('starts at the current hour and gives six hours', () => {
    const result = nextHours(weatherAt('2026-12-06T14:20:00+05:30', dayOfHours('2026-12-06')))
    expect(result).toHaveLength(6)
    expect(result[0].time).toBe('2026-12-06T14:00:00+05:30')
    expect(result[5].time).toBe('2026-12-06T19:00:00+05:30')
  })

  it('gives fewer than six when the day is nearly over', () => {
    const result = nextHours(weatherAt('2026-12-06T22:00:00+05:30', dayOfHours('2026-12-06')))
    expect(result).toHaveLength(2)
  })

  it('falls back to the start of the list when every hour is in the past', () => {
    const result = nextHours(weatherAt('2026-12-07T10:00:00+05:30', dayOfHours('2026-12-06')))
    expect(result).toHaveLength(6)
    expect(result[0].time).toBe('2026-12-06T00:00:00+05:30')
  })

  it('returns an empty list when there is no hourly data', () => {
    expect(nextHours(weatherAt('2026-12-06T14:00:00+05:30', []))).toEqual([])
  })
})

describe('placeLabel', () => {
  const at = (name: string, country: string): WeatherResponse['location'] =>
    ({ name, country, lat: 23.02, lon: 76.72 }) as WeatherResponse['location']

  it('joins the city and the full country name', () => {
    expect(placeLabel(at('Shanghai', 'CN'))).toBe('Shanghai, China')
  })

  it('shows only the city when there is no country', () => {
    expect(placeLabel(at('Shanghai', ''))).toBe('Shanghai')
  })

  it('falls back to the coordinates when there is no name and no country', () => {
    expect(placeLabel(at('', ''))).toBe('23.02, 76.72')
  })
})