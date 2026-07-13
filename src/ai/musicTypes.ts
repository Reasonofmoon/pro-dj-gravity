export const TRACK_IDS = ['KICK', 'BASS', 'LEAD', 'FX'] as const
export type TrackId = (typeof TRACK_IDS)[number]

export const SCALE_NAMES = ['C Minor', 'Phrygian', 'Major', 'Lydian', 'Blues'] as const
export type ScaleName = (typeof SCALE_NAMES)[number]

export const TEXTURE_IDS = ['metal', 'rubber', 'glass', 'wood', 'ice'] as const
export type TextureId = (typeof TEXTURE_IDS)[number]

export type LoopEvent = {
  readonly time: number
  readonly note: string
  readonly velocity: number
  readonly texture: TextureId
}

export type NoteRange = {
  readonly minOctave: number
  readonly maxOctave: number
}

export type DensityRange = {
  readonly min: number
  readonly max: number
}

export type QualityWeights = {
  readonly timing: number
  readonly harmony: number
  readonly roles: number
  readonly density: number
  readonly continuity: number
  readonly genreFit: number
}

export type QualityIssue =
  | { readonly kind: 'off_grid'; readonly track: TrackId }
  | { readonly kind: 'out_of_scale'; readonly track: TrackId }
  | { readonly kind: 'role_range'; readonly track: TrackId }
  | { readonly kind: 'density_low'; readonly track: TrackId }
  | { readonly kind: 'density_high'; readonly track: TrackId }
  | { readonly kind: 'boundary_crowding'; readonly track: TrackId }
  | { readonly kind: 'genre_mismatch'; readonly track: TrackId }

export type GenreProfile = {
  readonly bpm: { readonly min: number; readonly max: number }
  readonly scales: readonly ScaleName[]
  readonly density: Readonly<Record<TrackId, DensityRange>>
  readonly noteRanges: Readonly<Record<TrackId, NoteRange>>
  readonly textures: Readonly<Record<TrackId, TextureId>>
  readonly kickPattern: readonly number[]
  readonly weights: QualityWeights
}

export type LoopCandidate<Genre extends string = string> = {
  readonly genre: Genre
  readonly bpm: number
  readonly scale: ScaleName
  readonly loopBars: number
  readonly seed: number
  readonly tracks: Readonly<Record<TrackId, readonly LoopEvent[]>>
}
