import { describe, expect, it } from 'vitest'
import { countryName } from './country'

describe('countryName', () => {
  it('turns two-letter codes into full names', () => {
    expect(countryName('IN')).toBe('India')
    expect(countryName('CN')).toBe('China')
    expect(countryName('US')).toBe('United States')
    expect(countryName('GB')).toBe('United Kingdom')
  })

  it('does not care about capital letters', () => {
    expect(countryName('in')).toBe('India')
  })

  it('returns an empty text when there is no code', () => {
    expect(countryName(undefined)).toBe('')
    expect(countryName('')).toBe('')
  })

  it('keeps text that is already a full name', () => {
    expect(countryName('India')).toBe('India')
  })
})