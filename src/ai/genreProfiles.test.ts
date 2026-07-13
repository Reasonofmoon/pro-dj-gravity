import { describe, expect, it } from 'vitest'
import { GENRE_IDS, getGenreProfile } from './genreProfiles'

describe('genre profiles', () => {
  it('defines a profile for every supported genre', () => {
    expect(GENRE_IDS.map(getGenreProfile)).toHaveLength(7)
  })

  it('prioritizes a regular kick for house and sparse space for ambient', () => {
    expect(getGenreProfile('house').weights.genreFit).toBeGreaterThan(0)
    expect(getGenreProfile('house').kickPattern).toEqual([0, 4, 8, 12])
    expect(getGenreProfile('ambient').density.FX.max).toBeLessThan(8)
  })
})
