import { describe, expect, it } from 'vitest'
import { makeCityId, searchCities } from './citySearch'

describe('searchCities', () => {
  it('returns nothing for fewer than two letters', () => {
    expect(searchCities('')).toEqual([])
    expect(searchCities('i')).toEqual([])
  })

  it('finds a city by the start of its name, biggest first', () => {
    const hits = searchCities('indore')
    expect(hits.length).toBeGreaterThan(0)
    expect(hits[0].name).toBe('Indore')
    expect(hits[0].country).toBe('IN')
  })

  it('ignores capital letters and spaces around the text', () => {
    expect(searchCities('  INDORE ')[0].name).toBe('Indore')
  })

  it('never returns more results than the limit', () => {
    const hits = searchCities('san', 5)
    expect(hits.length).toBeGreaterThan(0)
    expect(hits.length).toBeLessThanOrEqual(5)
  })

  it('returns nothing when no city matches', () => {
    expect(searchCities('zzzzqqqq')).toEqual([])
  })

  it('finds the cities of a state when the state name is typed', () => {
    // This one needs the state names in cities.json (the step that downloads admin1CodesASCII.txt).
    const hits = searchCities('madhya')
    expect(hits.some((h) => h.state === 'Madhya Pradesh')).toBe(true)
  })
})

describe('makeCityId', () => {
  it('builds a lowercase id without spaces', () => {
    expect(makeCityId({ name: 'New Delhi', country: 'IN', lat: 28.6, lon: 77.2 })).toBe('new-delhi-in-28.6-77.2')
  })
})