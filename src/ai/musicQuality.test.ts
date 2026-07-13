import { describe, expect, it } from 'vitest'
import { evaluateCandidate } from './musicQuality'
import type { LoopCandidate } from './musicTypes'

const emptyTracks = { KICK: [], BASS: [], LEAD: [], FX: [] } as const

function candidateWith(track: keyof typeof emptyTracks, event: { readonly time: number; readonly note: string }) {
  const tracks = {
    ...emptyTracks,
    [track]: [{ ...event, velocity: 0.8, texture: 'wood' }],
  }
  return {
    genre: 'house',
    bpm: 128,
    scale: 'C Minor',
    loopBars: 1,
    seed: 1,
    tracks,
  } satisfies LoopCandidate<'house'>
}

describe('music quality test harness', () => {
  it('runs deterministic assertions', () => {
    expect(1 + 1).toBe(2)
  })

  it('reports an off-grid event', () => {
    const report = evaluateCandidate(candidateWith('KICK', { time: 0.13, note: 'C2' }))
    expect(report.issues).toContainEqual({ kind: 'off_grid', track: 'KICK' })
    expect(report.categories.timing).toBeLessThan(100)
  })

  it('reports notes outside the active scale', () => {
    const report = evaluateCandidate(candidateWith('LEAD', { time: 0, note: 'F#4' }))
    expect(report.issues).toContainEqual({ kind: 'out_of_scale', track: 'LEAD' })
  })

  it('reports a high-register bass', () => {
    const report = evaluateCandidate(candidateWith('BASS', { time: 0, note: 'C5' }))
    expect(report.issues).toContainEqual({ kind: 'role_range', track: 'BASS' })
  })
})
