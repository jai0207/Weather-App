import type { ConditionCode } from '../api/types'

export interface StormStage {
  code: ConditionCode
  sound: string
  label: string
}

/**
 * Maps elapsed focus progress (0 = start, 1 = complete) in Storm Timer mode
 * from a gathering storm through steady rain and clearing wind to sunny birdsong.
 */
export function stormStageAt(elapsedFraction: number, phase: 'work' | 'break'): StormStage {
  if (phase === 'break') {
    return { code: 'clear', sound: 'birds', label: 'Break · Clear skies' }
  }
  const p = Math.max(0, Math.min(1, elapsedFraction))
  if (p < 0.3) return { code: 'thunderstorm', sound: 'thunder', label: 'Deep focus · Storm rolling in' }
  if (p < 0.65) return { code: 'rain', sound: 'rain', label: 'In flow · Steady rain' }
  if (p < 0.9) return { code: 'partly_cloudy', sound: 'wind', label: 'Breaking through · Clouds parting' }
  return { code: 'clear', sound: 'birds', label: 'Final stretch · Clear skies' }
}
