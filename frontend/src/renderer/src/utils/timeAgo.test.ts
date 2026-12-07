import { describe, expect, it } from 'vitest'
import { timeAgo } from './timeAgo'

const MINUTE = 60_000 // milliseconds in one minute

describe('timeAgo', () => {
  it('says "just now" for the first minute', () => {
    expect(timeAgo(0)).toBe('just now')
    expect(timeAgo(59_000)).toBe('just now')
  })

  it('says "just now" when the clock is slightly off and the time is negative', () => {
    expect(timeAgo(-5_000)).toBe('just now')
  })

  it('counts minutes', () => {
    expect(timeAgo(MINUTE)).toBe('1 min ago')
    expect(timeAgo(5 * MINUTE)).toBe('5 min ago')
    expect(timeAgo(59 * MINUTE)).toBe('59 min ago')
  })

  it('switches to hours after an hour', () => {
    expect(timeAgo(60 * MINUTE)).toBe('1 hr ago')
    expect(timeAgo(150 * MINUTE)).toBe('2 hr ago')
  })
})