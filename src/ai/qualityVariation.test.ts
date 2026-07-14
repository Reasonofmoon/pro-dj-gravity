import { describe, expect, it } from 'vitest'
import { runQualityLoop } from './qualityLoop'
import { acceptVariation } from './qualityVariation'

function localSelection() {
  return runQualityLoop({ genre: 'house', bpm: 128, scale: 'C Minor', loopBars: 4, seed: 3 }).selected
}

describe('quality variation gate', () => {
  it('rejects malformed Gemini variation data', () => {
    expect(acceptVariation(localSelection(), { tracks: 'not-events' })).toMatchObject({ kind: 'rejected', reason: 'invalid' })
  })

  it('rejects a valid variation that scores lower than the local result', () => {
    const local = localSelection()
    const variation = { ...local.candidate, bpm: 60 }
    expect(acceptVariation(local, variation)).toMatchObject({ kind: 'rejected', reason: 'lower_score' })
  })

  it('accepts an equal-or-better valid variation', () => {
    const local = localSelection()
    expect(acceptVariation(local, local.candidate)).toMatchObject({ kind: 'accepted' })
  })
})
