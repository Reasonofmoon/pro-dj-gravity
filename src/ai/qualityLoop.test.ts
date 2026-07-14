import { describe, expect, it } from 'vitest'
import { runQualityLoop } from './qualityLoop'

describe('quality loop', () => {
  it('selects a result no worse than every valid attempt', () => {
    const result = runQualityLoop({ genre: 'house', bpm: 128, scale: 'C Minor', loopBars: 4, seed: 7 })
    expect(result.selected.report.score).toBe(Math.max(...result.attempts.map((attempt) => attempt.report.score)))
    expect(result.attempts.length).toBeLessThanOrEqual(4)
  })

  it('stops as soon as a candidate reaches the threshold', () => {
    const result = runQualityLoop({ genre: 'ambient', bpm: 70, scale: 'Lydian', loopBars: 4, seed: 9 })
    expect(result.selected.report.score).toBeGreaterThanOrEqual(82)
    expect(result.attempts.length).toBeLessThanOrEqual(4)
  })
})
