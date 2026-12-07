import { describe, expect, it } from 'vitest'
import { convertSpeed, convertTemp, speedLabel, tempSymbol } from './units'

describe('convertTemp', () => {
  it('converts Celsius to Fahrenheit', () => {
    expect(convertTemp(0, 'C', 'imperial')).toBe(32)               // freezing point
    expect(convertTemp(100, 'C', 'imperial')).toBe(212)            // boiling point
    expect(convertTemp(21, 'C', 'imperial')).toBeCloseTo(69.8, 5)  // an ordinary day
  })

  it('converts Fahrenheit to Celsius', () => {
    expect(convertTemp(32, 'F', 'metric')).toBeCloseTo(0, 5)
    expect(convertTemp(212, 'F', 'metric')).toBeCloseTo(100, 5)
  })

  it('leaves the number alone when the unit already matches', () => {
    expect(convertTemp(21, 'C', 'metric')).toBe(21)
    expect(convertTemp(70, 'F', 'imperial')).toBe(70)
  })

  it('understands unit text with a degree sign or a full word', () => {
    expect(convertTemp(0, '°C', 'imperial')).toBe(32)
    expect(convertTemp(32, 'Fahrenheit', 'metric')).toBeCloseTo(0, 5)
  })
})

describe('convertSpeed', () => {
  it('keeps km/h when metric is chosen', () => {
    expect(convertSpeed(100, 'km/h', 'metric')).toBe(100)
  })

  it('converts km/h to mph', () => {
    expect(convertSpeed(100, 'km/h', 'imperial')).toBeCloseTo(62.137, 2)
  })

  it('converts mph to km/h', () => {
    expect(convertSpeed(60, 'mph', 'metric')).toBeCloseTo(96.56, 2)
  })

  it('converts metres per second', () => {
    expect(convertSpeed(10, 'm/s', 'metric')).toBe(36)
  })

  it('keeps mph when imperial is chosen and the data is already mph', () => {
    expect(convertSpeed(60, 'mph', 'imperial')).toBeCloseTo(60, 5)
  })
})

describe('unit labels', () => {
  it('gives the right symbol for each system', () => {
    expect(tempSymbol('metric')).toBe('C')
    expect(tempSymbol('imperial')).toBe('F')
    expect(speedLabel('metric')).toBe('km/h')
    expect(speedLabel('imperial')).toBe('mph')
  })
})