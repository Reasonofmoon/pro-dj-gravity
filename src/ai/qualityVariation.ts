import { z } from 'zod'
import { GENRE_IDS, type GenreId } from './genreProfiles'
import { evaluateCandidate, type QualityReport } from './musicQuality'
import { SCALE_NAMES, TEXTURE_IDS, type LoopCandidate, type LoopEvent } from './musicTypes'
import type { QualityAttempt } from './qualityLoop'

const loopEventSchema = z.object({
  time: z.number().min(0),
  note: z.string().regex(/^[A-G](?:#|b)?-?\d+$/),
  velocity: z.number().min(0).max(1),
  texture: z.enum(TEXTURE_IDS),
})

const variationSchema = z.object({
  genre: z.enum(GENRE_IDS),
  bpm: z.number().min(60).max(200),
  scale: z.enum(SCALE_NAMES),
  loopBars: z.number().int().min(1).max(8),
  seed: z.number().int(),
  tracks: z.object({
    KICK: z.array(loopEventSchema),
    BASS: z.array(loopEventSchema),
    LEAD: z.array(loopEventSchema),
    FX: z.array(loopEventSchema),
  }),
})

export type VariationDecision =
  | { readonly kind: 'accepted'; readonly candidate: LoopCandidate<GenreId>; readonly report: QualityReport }
  | { readonly kind: 'rejected'; readonly reason: 'invalid' | 'lower_score' }

function toCandidate(value: z.infer<typeof variationSchema>): LoopCandidate<GenreId> {
  const toEvents = (events: readonly z.infer<typeof loopEventSchema>[]): readonly LoopEvent[] => events.map((event) => ({ ...event }))
  return {
    genre: value.genre,
    bpm: value.bpm,
    scale: value.scale,
    loopBars: value.loopBars,
    seed: value.seed,
    tracks: {
      KICK: toEvents(value.tracks.KICK),
      BASS: toEvents(value.tracks.BASS),
      LEAD: toEvents(value.tracks.LEAD),
      FX: toEvents(value.tracks.FX),
    },
  }
}

export function acceptVariation(local: QualityAttempt, rawVariation: unknown): VariationDecision {
  const parsed = variationSchema.safeParse(rawVariation)
  if (!parsed.success) return { kind: 'rejected', reason: 'invalid' }
  const candidate = toCandidate(parsed.data)
  const report = evaluateCandidate(candidate)
  if (report.score < local.report.score) return { kind: 'rejected', reason: 'lower_score' }
  return { kind: 'accepted', candidate, report }
}
