import { describe, expect, it } from 'vitest'
import { stormStageAt } from './stormTimer'

describe('stormStageAt', () => {
  it('starts in thunderstorm with thunder audio', () => {
    const stage = stormStageAt(0, 'work')
    expect(stage.code).toBe('thunderstorm')
    expect(stage.sound).toBe('thunder')
  })

  it('transitions to steady rain mid-session', () => {
    const stage = stormStageAt(0.45, 'work')
    expect(stage.code).toBe('rain')
    expect(stage.sound).toBe('rain')
  })

  it('parts into partly cloudy and wind near the end', () => {
    const stage = stormStageAt(0.75, 'work')
    expect(stage.code).toBe('partly_cloudy')
    expect(stage.sound).toBe('wind')
  })

  it('clears to sunny birdsong in the final stretch and during break', () => {
    const finish = stormStageAt(0.95, 'work')
    expect(finish.code).toBe('clear')
    expect(finish.sound).toBe('birds')

    const brk = stormStageAt(0.1, 'break')
    expect(brk.code).toBe('clear')
    expect(brk.sound).toBe('birds')
  })
})
