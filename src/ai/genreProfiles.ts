import type { GenreProfile } from './musicTypes'

export const GENRE_IDS = ['lofi', 'ambient', 'house', 'trap', 'jazz', 'dnb', 'classical'] as const
export type GenreId = (typeof GENRE_IDS)[number]

const BALANCED_WEIGHTS = {
  timing: 20,
  harmony: 20,
  roles: 18,
  density: 16,
  continuity: 10,
  genreFit: 16,
} as const

const PROFILES = {
  lofi: {
    bpm: { min: 70, max: 95 }, scales: ['C Minor', 'Blues'],
    density: { KICK: { min: 4, max: 12 }, BASS: { min: 4, max: 10 }, LEAD: { min: 3, max: 14 }, FX: { min: 0, max: 6 } },
    noteRanges: { KICK: { minOctave: 2, maxOctave: 3 }, BASS: { minOctave: 2, maxOctave: 3 }, LEAD: { minOctave: 3, maxOctave: 5 }, FX: { minOctave: 4, maxOctave: 6 } },
    textures: { KICK: 'wood', BASS: 'rubber', LEAD: 'wood', FX: 'ice' }, kickPattern: [0, 6, 8, 14], weights: BALANCED_WEIGHTS,
  },
  ambient: {
    bpm: { min: 60, max: 85 }, scales: ['C Minor', 'Lydian'],
    density: { KICK: { min: 0, max: 4 }, BASS: { min: 1, max: 5 }, LEAD: { min: 2, max: 8 }, FX: { min: 1, max: 5 } },
    noteRanges: { KICK: { minOctave: 2, maxOctave: 3 }, BASS: { minOctave: 2, maxOctave: 3 }, LEAD: { minOctave: 4, maxOctave: 6 }, FX: { minOctave: 4, maxOctave: 6 } },
    textures: { KICK: 'glass', BASS: 'rubber', LEAD: 'glass', FX: 'ice' }, kickPattern: [0, 12], weights: { ...BALANCED_WEIGHTS, density: 22, genreFit: 20 },
  },
  house: {
    bpm: { min: 118, max: 132 }, scales: ['C Minor', 'Phrygian'],
    density: { KICK: { min: 4, max: 16 }, BASS: { min: 4, max: 12 }, LEAD: { min: 4, max: 16 }, FX: { min: 2, max: 10 } },
    noteRanges: { KICK: { minOctave: 2, maxOctave: 3 }, BASS: { minOctave: 2, maxOctave: 3 }, LEAD: { minOctave: 3, maxOctave: 5 }, FX: { minOctave: 4, maxOctave: 6 } },
    textures: { KICK: 'wood', BASS: 'rubber', LEAD: 'metal', FX: 'ice' }, kickPattern: [0, 4, 8, 12], weights: { ...BALANCED_WEIGHTS, timing: 24, genreFit: 22 },
  },
  trap: {
    bpm: { min: 130, max: 160 }, scales: ['C Minor', 'Phrygian'],
    density: { KICK: { min: 5, max: 16 }, BASS: { min: 4, max: 10 }, LEAD: { min: 2, max: 12 }, FX: { min: 8, max: 24 } },
    noteRanges: { KICK: { minOctave: 2, maxOctave: 3 }, BASS: { minOctave: 2, maxOctave: 3 }, LEAD: { minOctave: 3, maxOctave: 5 }, FX: { minOctave: 4, maxOctave: 6 } },
    textures: { KICK: 'wood', BASS: 'rubber', LEAD: 'glass', FX: 'ice' }, kickPattern: [0, 3, 6, 8, 11, 14], weights: { ...BALANCED_WEIGHTS, genreFit: 22 },
  },
  jazz: {
    bpm: { min: 95, max: 145 }, scales: ['Blues', 'Major'],
    density: { KICK: { min: 3, max: 10 }, BASS: { min: 5, max: 14 }, LEAD: { min: 6, max: 20 }, FX: { min: 1, max: 8 } },
    noteRanges: { KICK: { minOctave: 2, maxOctave: 3 }, BASS: { minOctave: 2, maxOctave: 3 }, LEAD: { minOctave: 3, maxOctave: 5 }, FX: { minOctave: 4, maxOctave: 6 } },
    textures: { KICK: 'wood', BASS: 'rubber', LEAD: 'wood', FX: 'glass' }, kickPattern: [0, 3, 7, 10, 12, 15], weights: { ...BALANCED_WEIGHTS, harmony: 24, genreFit: 20 },
  },
  dnb: {
    bpm: { min: 168, max: 182 }, scales: ['C Minor', 'Phrygian'],
    density: { KICK: { min: 8, max: 20 }, BASS: { min: 6, max: 16 }, LEAD: { min: 5, max: 18 }, FX: { min: 6, max: 18 } },
    noteRanges: { KICK: { minOctave: 2, maxOctave: 3 }, BASS: { minOctave: 2, maxOctave: 3 }, LEAD: { minOctave: 3, maxOctave: 5 }, FX: { minOctave: 4, maxOctave: 6 } },
    textures: { KICK: 'wood', BASS: 'rubber', LEAD: 'metal', FX: 'ice' }, kickPattern: [0, 2, 6, 8, 10, 14], weights: { ...BALANCED_WEIGHTS, timing: 24, density: 20 },
  },
  classical: {
    bpm: { min: 75, max: 125 }, scales: ['Major', 'Lydian'],
    density: { KICK: { min: 0, max: 6 }, BASS: { min: 2, max: 8 }, LEAD: { min: 5, max: 16 }, FX: { min: 1, max: 7 } },
    noteRanges: { KICK: { minOctave: 2, maxOctave: 3 }, BASS: { minOctave: 2, maxOctave: 3 }, LEAD: { minOctave: 3, maxOctave: 6 }, FX: { minOctave: 4, maxOctave: 6 } },
    textures: { KICK: 'wood', BASS: 'wood', LEAD: 'metal', FX: 'glass' }, kickPattern: [0, 8], weights: { ...BALANCED_WEIGHTS, harmony: 24, density: 18 },
  },
} as const satisfies Record<GenreId, GenreProfile>

export function getGenreProfile(genre: GenreId): GenreProfile {
  return PROFILES[genre]
}
