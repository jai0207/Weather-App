import { describe, expect, it } from 'vitest'
import { pickDawnCity, sunriseLongitude } from './dawnChaser'

describe('sunriseLongitude', () => {
  it('places 6 AM solar time near 0° at 06:00 UTC', () => {
    expect(sunriseLongitude(new Date('2026-12-11T06:00:00Z'))).toBeCloseTo(0, 4)
  })

  it('places 6 AM solar time near +90°E at 00:00 UTC', () => {
    expect(sunriseLongitude(new Date('2026-12-11T00:00:00Z'))).toBeCloseTo(90, 4)
  })

  it('places 6 AM solar time near -90°W at 12:00 UTC', () => {
    expect(sunriseLongitude(new Date('2026-12-11T12:00:00Z'))).toBeCloseTo(-90, 4)
  })
})

describe('pickDawnCity', () => {
  const cities = [
    { name: 'London', lat: 51.5, lng: -0.1 },
    { name: 'Dhaka', lat: 23.7, lng: 90.4 },
    { name: 'New Orleans', lat: 30.0, lng: -90.0 }
  ]

  it('picks the city on the active 6 AM sunrise meridian', () => {
    expect(pickDawnCity(cities, new Date('2026-12-11T00:00:00Z'))?.name).toBe('Dhaka')
    expect(pickDawnCity(cities, new Date('2026-12-11T12:00:00Z'))?.name).toBe('New Orleans')
  })

  it('skips recently visited cities when cycling along the dawn line', () => {
    const picked = pickDawnCity(cities, new Date('2026-12-11T00:00:00Z'), ['Dhaka'])
    expect(picked?.name).not.toBe('Dhaka')
  })
})
