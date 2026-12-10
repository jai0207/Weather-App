import { describe, expect, it } from 'vitest'                                     // test tools
import { callStatus, formatDiff, hourIn, offsetMinutes, timeDifference } from './hereVsThere' // functions under test

const winter = new Date('2026-12-10T12:00:00Z') // a December day, so no summer-time surprises

describe('offsetMinutes', () => {
  it('reads real zones', () => {
    expect(offsetMinutes('Asia/Kolkata', winter)).toBe(330)
    expect(offsetMinutes('Asia/Tokyo', winter)).toBe(540)
    expect(offsetMinutes('UTC', winter)).toBe(0)
  })

  it('returns null for an unknown zone', () => {
    expect(offsetMinutes('Nowhere/Land', winter)).toBeNull()
  })
})

describe('timeDifference', () => {
  it('uses real zones when they differ', () => {
    expect(timeDifference('Europe/London', 'Asia/Tokyo', 0, 139, winter)).toEqual({ hours: 9, estimated: false })
    expect(timeDifference('Asia/Tokyo', 'Asia/Kolkata', 139, 77, winter)).toEqual({ hours: -3.5, estimated: false })
  })

  it('says zero for close places in the same zone', () => {
    expect(timeDifference('Asia/Kolkata', 'Asia/Kolkata', 76.7, 77.4, winter)).toEqual({ hours: 0, estimated: false })
  })

  it('estimates from longitude when the zone is the same but the places are far apart', () => {
    expect(timeDifference('Asia/Kolkata', 'Asia/Kolkata', 76, -74, winter)).toEqual({ hours: -10, estimated: true })
  })
})

describe('formatDiff', () => {
  it('writes the gap', () => {
    expect(formatDiff(0)).toBe('Same time')
    expect(formatDiff(9)).toBe('9 h ahead')
    expect(formatDiff(-5.5)).toBe('5 h 30 min behind')
  })
})

describe('hourIn', () => {
  it('reads the hour in a zone', () => {
    expect(hourIn(winter, 'UTC')).toBe(12)
    expect(hourIn(winter, 'Asia/Tokyo')).toBe(21)
  })
})

describe('callStatus', () => {
  it('knows when both are awake', () => {
    expect(callStatus(10, 15)).toBe('good')
  })

  it('knows who is asleep', () => {
    expect(callStatus(10, 3)).toBe('destAsleep')
    expect(callStatus(2, 15)).toBe('homeAsleep')
    expect(callStatus(2, 23)).toBe('bothAsleep')
  })

  it('treats 22:00 as bedtime and 8:00 as morning', () => {
    expect(callStatus(8, 21)).toBe('good')
    expect(callStatus(8, 22)).toBe('destAsleep')
  })
})