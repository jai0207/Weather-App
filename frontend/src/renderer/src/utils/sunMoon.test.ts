import { describe, expect, it } from 'vitest' // test tools
import { dayLength, moonPhase, sunInfo } from './sunMoon' // the functions under test

describe('moonPhase', () => {
  it('finds a known new moon', () => {
    expect(moonPhase(new Date('2000-01-06T18:30:00Z')).name).toBe('New moon') // new moon of January 2000
  })

  it('finds a known full moon', () => {
    expect(moonPhase(new Date('2000-01-21T04:40:00Z')).name).toBe('Full moon') // full moon of January 2000
  })

  it('keeps the lit part between 0 and 100', () => {
    const lit = moonPhase(new Date('2026-12-10T12:00:00Z')).illumination // any day
    expect(lit).toBeGreaterThanOrEqual(0)
    expect(lit).toBeLessThanOrEqual(100)
  })
})

describe('sunInfo', () => {
  it('gives about twelve hours of daylight on the equator at the equinox', () => {
    const info = sunInfo('2026-03-20', 0, 0) // equator, equinox
    if (info.kind !== 'normal') throw new Error('expected a normal day')
    expect(info.dayLengthMin).toBeGreaterThan(11.9 * 60)
    expect(info.dayLengthMin).toBeLessThan(12.3 * 60)
  })

  it('puts sunrise before sunset', () => {
    const info = sunInfo('2026-12-10', 23.02, 76.72) // Ashta
    if (info.kind !== 'normal') throw new Error('expected a normal day')
    expect(info.sunrise.getTime()).toBeLessThan(info.sunset.getTime())
  })

  it('has no sunrise in the polar winter', () => {
    expect(sunInfo('2026-12-21', 80, 0).kind).toBe('polarNight')
  })

  it('has no sunset in the polar summer', () => {
    expect(sunInfo('2026-06-21', 80, 0).kind).toBe('midnightSun')
  })

  it('reports an unreadable date', () => {
    expect(sunInfo('nonsense', 0, 0).kind).toBe('unknown')
  })
})

describe('dayLength', () => {
  it('writes hours and minutes', () => {
    expect(dayLength(672)).toBe('11 h 12 min')
  })
})