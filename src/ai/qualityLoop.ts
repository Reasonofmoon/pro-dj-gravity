import { evaluateCandidate, type QualityReport } from './musicQuality'
import { generateCandidate, refineCandidate, type GenerationInput } from './localLoopGenerator'
import type { GenreId } from './genreProfiles'
import type { LoopCandidate } from './musicTypes'

export type QualityAttempt = {
  readonly candidate: LoopCandidate<GenreId>
  readonly report: QualityReport
}

export type QualityLoopResult = {
  readonly attempts: readonly QualityAttempt[]
  readonly selected: QualityAttempt
}

const QUALITY_THRESHOLD = 82
const MAX_ATTEMPTS = 4

function chooseBest(attempts: readonly QualityAttempt[]): QualityAttempt {
  const first = attempts[0]
  if (first === undefined) throw new Error('Quality loop requires at least one attempt')
  return attempts.reduce((best, attempt) => attempt.report.score > best.report.score ? attempt : best, first)
}

export function runQualityLoop(input: GenerationInput): QualityLoopResult {
  const attempts: QualityAttempt[] = []
  let candidate = generateCandidate(input)

  for (let index = 0; index < MAX_ATTEMPTS; index += 1) {
    const report = evaluateCandidate(candidate)
    const attempt = { candidate, report }
    attempts.push(attempt)
    if (report.score >= QUALITY_THRESHOLD) return { attempts, selected: chooseBest(attempts) }
    candidate = refineCandidate(candidate, report.issues)
  }

  return { attempts, selected: chooseBest(attempts) }
}
