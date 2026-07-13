import { getGenreProfile, type GenreId } from './genreProfiles'
import { TRACK_IDS, type LoopCandidate, type LoopEvent, type QualityIssue, type ScaleName, type TrackId } from './musicTypes'

export type GenerationInput = {
  readonly genre: GenreId
  readonly bpm: number
  readonly scale: ScaleName
  readonly loopBars: number
  readonly seed: number
}

const SCALE_NOTES = {
  'C Minor': ['C', 'Eb', 'F', 'G', 'Bb'],
  Phrygian: ['C', 'Db', 'Eb', 'F', 'G', 'Ab', 'Bb'],
  Major: ['C', 'D', 'E', 'F', 'G', 'A', 'B'],
  Lydian: ['C', 'D', 'E', 'F#', 'G', 'A', 'B'],
  Blues: ['C', 'Eb', 'F', 'Gb', 'G', 'Bb'],
} as const

function seededRandom(seed: number): () => number {
  let state = seed >>> 0
  return () => {
    state += 0x6d2b79f5
    let value = state
    value = Math.imul(value ^ value >>> 15, value | 1)
    value ^= value + Math.imul(value ^ value >>> 7, value | 61)
    return ((value ^ value >>> 14) >>> 0) / 4294967296
  }
}

function gridDuration(bpm: number): number {
  return 60 / bpm / 4
}

function noteFor(track: TrackId, scale: ScaleName, index: number): string {
  const notes = SCALE_NOTES[scale]
  const pitch = notes[index % notes.length]
  const octave = track === 'KICK' || track === 'BASS' ? 2 : track === 'LEAD' ? 4 : 5
  return `${pitch}${octave}`
}

function eventAt(track: TrackId, step: number, input: GenerationInput, random: () => number): LoopEvent {
  const profile = getGenreProfile(input.genre)
  return {
    time: step * gridDuration(input.bpm),
    note: noteFor(track, input.scale, Math.floor(random() * SCALE_NOTES[input.scale].length)),
    velocity: 0.55 + random() * 0.35,
    texture: profile.textures[track],
  }
}

function createTrack(track: TrackId, input: GenerationInput, random: () => number): readonly LoopEvent[] {
  const profile = getGenreProfile(input.genre)
  const baseSteps = track === 'KICK' ? profile.kickPattern : []
  const minimum = Math.max(profile.density[track].min, baseSteps.length)
  const steps = [...baseSteps]
  let nextStep = track === 'FX' ? 2 : 1
  while (steps.length < minimum) {
    if (!steps.includes(nextStep)) steps.push(nextStep)
    nextStep += track === 'FX' ? 4 : 2
  }
  return steps.sort((left, right) => left - right).map((step) => eventAt(track, step, input, random))
}

export function generateCandidate(input: GenerationInput): LoopCandidate<GenreId> {
  const random = seededRandom(input.seed)
  return {
    ...input,
    tracks: {
      KICK: createTrack('KICK', input, random),
      BASS: createTrack('BASS', input, random),
      LEAD: createTrack('LEAD', input, random),
      FX: createTrack('FX', input, random),
    },
  }
}

function replaceTrack(candidate: LoopCandidate<GenreId>, track: TrackId, events: readonly LoopEvent[]): LoopCandidate<GenreId> {
  return {
    ...candidate,
    tracks: { ...candidate.tracks, [track]: events },
  }
}

function boundedOctave(track: TrackId, candidate: LoopCandidate<GenreId>): number {
  return getGenreProfile(candidate.genre).noteRanges[track].minOctave
}

function withScaleNotes(candidate: LoopCandidate<GenreId>, track: TrackId): LoopCandidate<GenreId> {
  const notes = SCALE_NOTES[candidate.scale]
  return replaceTrack(candidate, track, candidate.tracks[track].map((event, index) => ({
    ...event,
    note: `${notes[index % notes.length]}${boundedOctave(track, candidate)}`,
  })))
}

function withTargetDensity(candidate: LoopCandidate<GenreId>, track: TrackId): LoopCandidate<GenreId> {
  const profile = getGenreProfile(candidate.genre)
  const target = profile.density[track].min
  const current = candidate.tracks[track]
  const random = seededRandom(candidate.seed + TRACK_IDS.indexOf(track))
  const input: GenerationInput = { genre: candidate.genre, bpm: candidate.bpm, scale: candidate.scale, loopBars: candidate.loopBars, seed: candidate.seed }
  const additional = Array.from({ length: Math.max(0, target - current.length) }, (_, index) => eventAt(track, (index + 1) * 2, input, random))
  return replaceTrack(candidate, track, [...current, ...additional].slice(0, profile.density[track].max))
}

function applyIssue(candidate: LoopCandidate<GenreId>, issue: QualityIssue): LoopCandidate<GenreId> {
  switch (issue.kind) {
    case 'off_grid': {
      const grid = gridDuration(candidate.bpm)
      return replaceTrack(candidate, issue.track, candidate.tracks[issue.track].map((event) => ({ ...event, time: Math.round(event.time / grid) * grid })))
    }
    case 'out_of_scale':
    case 'role_range':
      return withScaleNotes(candidate, issue.track)
    case 'density_low':
      return withTargetDensity(candidate, issue.track)
    case 'density_high': {
      const maximum = getGenreProfile(candidate.genre).density[issue.track].max
      return replaceTrack(candidate, issue.track, candidate.tracks[issue.track].slice(0, maximum))
    }
    case 'boundary_crowding': {
      const grid = gridDuration(candidate.bpm)
      return replaceTrack(candidate, issue.track, candidate.tracks[issue.track].map((event) => event.time === 0 ? { ...event, time: grid * 2 } : event))
    }
    case 'genre_mismatch': {
      const input: GenerationInput = { genre: candidate.genre, bpm: candidate.bpm, scale: candidate.scale, loopBars: candidate.loopBars, seed: candidate.seed }
      const random = seededRandom(candidate.seed)
      return replaceTrack(candidate, 'KICK', createTrack('KICK', input, random))
    }
  }
}

export function refineCandidate(candidate: LoopCandidate<GenreId>, issues: readonly QualityIssue[]): LoopCandidate<GenreId> {
  return issues.reduce(applyIssue, candidate)
}
