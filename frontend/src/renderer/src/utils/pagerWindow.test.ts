import { describe, expect, it } from 'vitest'
import { pagerWindow } from './pagerWindow'

describe('pagerWindow', () => {
  it('shows everything when there are fewer cities than slots', () => {
    expect(pagerWindow(3, 1, 6)).toEqual({ start: 0, end: 3 })
  })

  it('starts at the first city when the active one is near the start', () => {
    expect(pagerWindow(12, 0, 6)).toEqual({ start: 0, end: 6 })
    expect(pagerWindow(12, 1, 6)).toEqual({ start: 0, end: 6 })
  })

  it('slides along with the active city in the middle', () => {
    expect(pagerWindow(12, 5, 6)).toEqual({ start: 3, end: 9 })
  })

  it('stops at the last page when the active city is near the end', () => {
    expect(pagerWindow(12, 11, 6)).toEqual({ start: 6, end: 12 })
  })

  it('starts at the beginning when the shown city is not saved', () => {
    expect(pagerWindow(12, -1, 6)).toEqual({ start: 0, end: 6 })
  })
})