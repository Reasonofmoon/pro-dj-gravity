import { getGenreProfile, type GenreId } from './genreProfiles'
import { TRACK_IDS, type LoopCandidate, type QualityIssue } from './musicTypes'

export type QualityCategories = {
  readonly timing: number
  readonly harmony: number
  readonly roles: number
  readonly density: number
  readonly continuity: number
  readonly genreFit: number
}

export type QualityReport = {
  readonly score: number
  readonly categories: QualityCategories
  readonly issues: readonly QualityIssue[]
}

const SCALE_PITCH_CLASSES = {
  'C Minor': ['C', 'D#', 'Eb', 'F', 'G', 'A#', 'Bb'],
  Phrygian: ['C', 'C#', 'Db', 'D#', 'Eb', 'F', 'G', 'G#', 'Ab', 'A#', 'Bb'],
  Major: ['C', 'D', 'E', 'F', 'G', 'A', 'B'],
  Lydian: ['C', 'D', 'E', 'F#', 'Gb', 'G', 'A', 'B'],
  Blues: ['C', 'D#', 'Eb', 'F', 'F#', 'Gb', 'G', 'A#', 'Bb'],
} as const

function clampScore(value: number): number {
  return Math.max(0, Math.min(100, Math.round(value)))
}

function gridDuration(bpm: number): number {
  return 60 / bpm / 4
}

function isOnGrid(time: number, bpm: number): boolean {
  const grid = gridDuration(bpm)
  return Math.abs(time / grid - Math.round(time / grid)) < 0.0001
}

function parseNote(note: string): { readonly pitchClass: string; readonly octave: number } | null {
  const match = /^([A-G](?:#|b)?)(-?\d+)$/.exec(note)
  if (match === null) return null
  const pitchClass = match[1]
  const octaveText = match[2]
  if (pitchClass === undefined || octaveText === undefined) return null
  return { pitchClass, octave: Number(octaveText) }
}

function eventRatio(total: number, invalid: number): number {
  if (total === 0) return 100
  return 100 * (1 - invalid / total)
}

function issueKey(issue: QualityIssue): string {
  return `${issue.kind}:${issue.track}`
}

function uniqueIssues(issues: readonly QualityIssue[]): readonly QualityIssue[] {
  const seen = new Set<string>()
  return issues.filter((issue) => {
    const key = issueKey(issue)
    if (seen.has(key)) return false
    seen.add(key)
    return true
  })
}

export function evaluateCandidate(candidate: LoopCandidate<GenreId>): QualityReport {
  const profile = getGenreProfile(candidate.genre)
  const issues: QualityIssue[] = []
  const events = TRACK_IDS.flatMap((track) => candidate.tracks[track])
  const offGrid = TRACK_IDS.filter((track) => candidate.tracks[track].some((event) => !isOnGrid(event.time, candidate.bpm)))
  offGrid.forEach((track) => issues.push({ kind: 'off_grid', track }))

  const allowedPitches = SCALE_PITCH_CLASSES[candidate.scale]
  const outOfScale = TRACK_IDS.filter((track) => candidate.tracks[track].some((event) => {
    const parsed = parseNote(event.note)
    return parsed === null || !allowedPitches.some((pitch) => pitch === parsed.pitchClass)
  }))
  outOfScale.forEach((track) => issues.push({ kind: 'out_of_scale', track }))

  const roleMismatch = TRACK_IDS.filter((track) => candidate.tracks[track].some((event) => {
    const parsed = parseNote(event.note)
    if (parsed === null) return false
    const range = profile.noteRanges[track]
    return parsed.octave < range.minOctave || parsed.octave > range.maxOctave
  }))
  roleMismatch.forEach((track) => issues.push({ kind: 'role_range', track }))

  TRACK_IDS.forEach((track) => {
    const count = candidate.tracks[track].length
    const range = profile.density[track]
    if (count < range.min) issues.push({ kind: 'density_low', track })
    if (count > range.max) issues.push({ kind: 'density_high', track })
  })

  const loopDuration = 60 / candidate.bpm * 4 * candidate.loopBars
  const boundaryWindow = gridDuration(candidate.bpm) * 2
  TRACK_IDS.forEach((track) => {
    const boundaryEvents = candidate.tracks[track].filter((event) => event.time < boundaryWindow || event.time > loopDuration - boundaryWindow)
    if (boundaryEvents.length > 3) issues.push({ kind: 'boundary_crowding', track })
  })

  const kickTimes = new Set(candidate.tracks.KICK.map((event) => Math.round(event.time / gridDuration(candidate.bpm))))
  const hasKickPattern = profile.kickPattern.every((beat) => kickTimes.has(beat))
  if (!hasKickPattern) issues.push({ kind: 'genre_mismatch', track: 'KICK' })
  if (candidate.bpm < profile.bpm.min || candidate.bpm > profile.bpm.max) issues.push({ kind: 'genre_mismatch', track: 'KICK' })

  const categories = {
    timing: eventRatio(events.length, offGrid.reduce((count, track) => count + candidate.tracks[track].length, 0)),
    harmony: eventRatio(events.length, outOfScale.reduce((count, track) => count + candidate.tracks[track].length, 0)),
    roles: eventRatio(events.length, roleMismatch.reduce((count, track) => count + candidate.tracks[track].length, 0)),
    density: clampScore(100 - TRACK_IDS.filter((track) => {
      const count = candidate.tracks[track].length
      const range = profile.density[track]
      return count < range.min || count > range.max
    }).length * 25),
    continuity: clampScore(100 - TRACK_IDS.filter((track) => candidate.tracks[track].filter((event) => event.time < boundaryWindow || event.time > loopDuration - boundaryWindow).length > 3).length * 25),
    genreFit: clampScore((hasKickPattern ? 70 : 0) + (candidate.bpm >= profile.bpm.min && candidate.bpm <= profile.bpm.max ? 30 : 0)),
  } satisfies QualityCategories

  const weights = profile.weights
  const totalWeight = weights.timing + weights.harmony + weights.roles + weights.density + weights.continuity + weights.genreFit
  const score = clampScore((
    categories.timing * weights.timing +
    categories.harmony * weights.harmony +
    categories.roles * weights.roles +
    categories.density * weights.density +
    categories.continuity * weights.continuity +
    categories.genreFit * weights.genreFit
  ) / totalWeight)

  return { score, categories, issues: uniqueIssues(issues) }
}
