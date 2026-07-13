import { describe, expect, it } from 'vitest'
import { generateCandidate, refineCandidate } from './localLoopGenerator'
import { evaluateCandidate } from './musicQuality'
import type { LoopCandidate } from './musicTypes'

describe('local loop generator', () => {
  it('returns identical events for identical generation input', () => {
    const input = { genre: 'lofi', bpm: 82, scale: 'C Minor', loopBars: 4, seed: 42 } as const
    expect(generateCandidate(input)).toEqual(generateCandidate(input))
  })

  it('repairs an out-of-scale lead without changing the source candidate', () => {
    const source = {
      genre: 'house', bpm: 128, scale: 'C Minor', loopBars: 1, seed: 1,
      tracks: {
        KICK: [{ time: 0, note: 'C2', velocity: 0.8, texture: 'wood' }],
        BASS: [],
        LEAD: [{ time: 0, note: 'F#4', velocity: 0.8, texture: 'metal' }],
        FX: [],
      },
    } satisfies LoopCandidate<'house'>
    const refined = refineCandidate(source, [{ kind: 'out_of_scale', track: 'LEAD' }])
    expect(evaluateCandidate(refined).issues).not.toContainEqual({ kind: 'out_of_scale', track: 'LEAD' })
    expect(source.tracks.LEAD[0]?.note).toBe('F#4')
  })
})
