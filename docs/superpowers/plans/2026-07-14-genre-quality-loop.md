# Genre Quality Loop Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a deterministic, genre-aware local music generation loop that selects the best validated candidate and permits only equal-or-better Gemini variations.

**Architecture:** Pure TypeScript modules own fixed music vocabulary, genre profiles, scoring, and bounded refinement. A small adapter converts the selected result into the existing Tone.js `TrackManager` event shape; React only triggers the pipeline and displays its result. Gemini stays at the boundary and its output must pass the same evaluator before use.

**Tech Stack:** React 19, TypeScript 5.9, Vite, Zod 4, Vitest, Tone.js, `@google/genai`.

## Global Constraints

- Local generation must work with no network access or Gemini key.
- Same genre, seed, BPM, scale, and loop bars must produce identical events and score.
- All pipeline modules are pure, use immutable inputs/outputs, and have no Tone.js or React dependency.
- A run has at most four attempts and selects the highest-scoring valid candidate.
- A Gemini variation is accepted only after Zod parsing and when its score is at least the selected local score.
- Tests must run without audio hardware, browser canvas, network calls, or secrets.
- New types use `readonly` fields and discriminated unions; external data is parsed with Zod.

---

## File Structure

| File | Responsibility |
| --- | --- |
| `src/ai/musicTypes.ts` | Shared, immutable event, track, candidate, issue, and result contracts. |
| `src/ai/genreProfiles.ts` | Fixed profiles for the seven supported genres. |
| `src/ai/musicQuality.ts` | Pure evaluator for timing, harmony, roles, density, continuity, and genre fit. |
| `src/ai/localLoopGenerator.ts` | Seeded candidate generator and issue-driven refiner. |
| `src/ai/qualityLoop.ts` | Bounded Generate → Verify → Refine → Select coordinator. |
| `src/ai/qualityVariation.ts` | Gemini variation parsing and non-degrading acceptance gate. |
| `src/ai/*.test.ts` | Unit and pipeline scenarios. |
| `package.json` | Vitest dependency and `test` / `test:run` scripts. |
| `src/ProDJStation.tsx` | Calls selected local loop for Auto Match and Remix; adapts immutable events to `TrackManager`. |
| `src/ai/genrePresets.ts` | Uses local genre result by default; asks Gemini only for optional variation. |

### Task 1: Install an isolated test runner

**Files:**
- Modify: `package.json`
- Create: `src/ai/musicQuality.test.ts`

**Interfaces:**
- Produces: `npm run test:run`, which runs all `src/**/*.test.ts` files once.

- [ ] **Step 1: Write the failing test command contract**

Add this test skeleton before installing Vitest:

```ts
import { describe, expect, it } from 'vitest'

describe('music quality test harness', () => {
  it('runs deterministic assertions', () => {
    expect(1 + 1).toBe(2)
  })
})
```

- [ ] **Step 2: Run it to verify it fails because Vitest is absent**

Run: `npm run test:run`

Expected: FAIL because the `test:run` script or `vitest` executable does not exist.

- [ ] **Step 3: Add Vitest and scripts**

Install with `npm install --save-dev vitest`. Add these script entries:

```json
"test": "vitest",
"test:run": "vitest run"
```

- [ ] **Step 4: Run the test to verify the harness passes**

Run: `npm run test:run`

Expected: PASS with one test and no browser, audio, or network setup.

- [ ] **Step 5: Commit**

```powershell
git add package.json package-lock.json src/ai/musicQuality.test.ts
git commit -m "test: add music quality test runner"
```

### Task 2: Define music contracts and genre profiles

**Files:**
- Create: `src/ai/musicTypes.ts`
- Create: `src/ai/genreProfiles.ts`
- Create: `src/ai/genreProfiles.test.ts`

**Interfaces:**
- Produces: `GenreId`, `LoopEvent`, `LoopCandidate`, `QualityIssue`, `GenreProfile`, `getGenreProfile(genre: GenreId): GenreProfile`.
- Consumes: no runtime dependency beyond TypeScript.

- [ ] **Step 1: Write failing profile tests**

```ts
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
```

- [ ] **Step 2: Run the profile test and verify the missing-module failure**

Run: `npm run test:run -- src/ai/genreProfiles.test.ts`

Expected: FAIL because `./genreProfiles` does not exist.

- [ ] **Step 3: Implement immutable contracts and all profiles**

Use these core contracts:

```ts
export const TRACK_IDS = ['KICK', 'BASS', 'LEAD', 'FX'] as const
export type TrackId = (typeof TRACK_IDS)[number]

export type LoopEvent = {
  readonly time: number
  readonly note: string
  readonly velocity: number
  readonly texture: 'metal' | 'rubber' | 'glass' | 'wood' | 'ice'
}

export type LoopCandidate = {
  readonly genre: GenreId
  readonly bpm: number
  readonly scale: ScaleName
  readonly loopBars: number
  readonly seed: number
  readonly tracks: Readonly<Record<TrackId, readonly LoopEvent[]>>
}

export type QualityIssue =
  | { readonly kind: 'off_grid'; readonly track: TrackId }
  | { readonly kind: 'out_of_scale'; readonly track: TrackId }
  | { readonly kind: 'role_range'; readonly track: TrackId }
  | { readonly kind: 'density_low'; readonly track: TrackId }
  | { readonly kind: 'density_high'; readonly track: TrackId }
  | { readonly kind: 'boundary_crowding'; readonly track: TrackId }
  | { readonly kind: 'genre_mismatch'; readonly track: TrackId }
```

Declare `GENRE_IDS` as the seven current preset IDs and use `satisfies Record<GenreId, GenreProfile>` to make a missing profile a compile-time error. Each profile must specify BPM bounds, scale, density bounds per track, note-role octave bounds, textures, required KICK pattern, and six positive scoring weights.

- [ ] **Step 4: Run focused and full tests**

Run: `npm run test:run -- src/ai/genreProfiles.test.ts`

Expected: PASS.

Run: `npm run test:run`

Expected: PASS.

- [ ] **Step 5: Commit**

```powershell
git add src/ai/musicTypes.ts src/ai/genreProfiles.ts src/ai/genreProfiles.test.ts
git commit -m "feat: define genre quality profiles"
```

### Task 3: Build the pure evaluator

**Files:**
- Create: `src/ai/musicQuality.ts`
- Modify: `src/ai/musicQuality.test.ts`

**Interfaces:**
- Consumes: `LoopCandidate`, `GenreProfile`, and `QualityIssue` from Task 2.
- Produces: `evaluateCandidate(candidate: LoopCandidate): QualityReport`, where `QualityReport` contains `readonly score`, `readonly categories`, and `readonly issues`.

- [ ] **Step 1: Write failing diagnostic tests**

```ts
it('reports an off-grid event without accepting it as timing-perfect', () => {
  const report = evaluateCandidate(candidateWith({ track: 'KICK', time: 0.13 }))
  expect(report.issues).toContainEqual({ kind: 'off_grid', track: 'KICK' })
  expect(report.categories.timing).toBeLessThan(100)
})

it('reports notes outside the active scale', () => {
  const report = evaluateCandidate(candidateWith({ track: 'LEAD', note: 'F#4' }))
  expect(report.issues).toContainEqual({ kind: 'out_of_scale', track: 'LEAD' })
})

it('reports crowded loop boundaries', () => {
  const report = evaluateCandidate(candidateWithBoundaryCluster())
  expect(report.issues).toContainEqual({ kind: 'boundary_crowding', track: 'FX' })
})
```

Fixture helpers must create complete immutable `LoopCandidate` values with a known House profile and a 4-bar, 128 BPM loop.

- [ ] **Step 2: Run tests and confirm evaluator symbols are missing**

Run: `npm run test:run -- src/ai/musicQuality.test.ts`

Expected: FAIL because `evaluateCandidate` does not exist.

- [ ] **Step 3: Implement scoring and issue generation**

Implement individual pure functions for grid timing, scale membership, track role range, density, boundary continuity, and genre fit. Combine their weighted values into `Math.round(total)` clamped to 0–100. Deduplicate issues by `kind + track` before returning them. Base grid size on `60 / bpm / 4` and loop duration on `60 / bpm * 4 * loopBars`.

- [ ] **Step 4: Add role and genre-fit tests, then run**

```ts
it('penalizes a high-register bass in a house loop', () => {
  const report = evaluateCandidate(candidateWith({ track: 'BASS', note: 'C5' }))
  expect(report.issues).toContainEqual({ kind: 'role_range', track: 'BASS' })
})

it('rewards the house downbeat kick pattern', () => {
  expect(evaluateCandidate(regularHouseCandidate()).categories.genreFit).toBeGreaterThan(80)
})
```

Run: `npm run test:run -- src/ai/musicQuality.test.ts`

Expected: PASS with all evaluator cases.

- [ ] **Step 5: Commit**

```powershell
git add src/ai/musicQuality.ts src/ai/musicQuality.test.ts
git commit -m "feat: evaluate generated loop quality"
```

### Task 4: Generate and refine deterministic candidates

**Files:**
- Create: `src/ai/localLoopGenerator.ts`
- Create: `src/ai/localLoopGenerator.test.ts`

**Interfaces:**
- Consumes: contracts, profiles, and `QualityReport` from Tasks 2–3.
- Produces: `generateCandidate(input: GenerationInput): LoopCandidate` and `refineCandidate(candidate: LoopCandidate, issues: readonly QualityIssue[]): LoopCandidate`.

- [ ] **Step 1: Write failing deterministic-generation tests**

```ts
it('returns identical events for identical generation input', () => {
  const input = { genre: 'lofi', bpm: 82, scale: 'C Minor', loopBars: 4, seed: 42 } as const
  expect(generateCandidate(input)).toEqual(generateCandidate(input))
})

it('repairs an out-of-scale lead without changing the source candidate', () => {
  const source = candidateWith({ track: 'LEAD', note: 'F#4' })
  const refined = refineCandidate(source, [{ kind: 'out_of_scale', track: 'LEAD' }])
  expect(refined).not.toBe(source)
  expect(evaluateCandidate(refined).issues).not.toContainEqual({ kind: 'out_of_scale', track: 'LEAD' })
  expect(source.tracks.LEAD[0]?.note).toBe('F#4')
})
```

- [ ] **Step 2: Run tests and verify missing implementation failure**

Run: `npm run test:run -- src/ai/localLoopGenerator.test.ts`

Expected: FAIL because `generateCandidate` and `refineCandidate` do not exist.

- [ ] **Step 3: Implement a seeded PRNG and generation patterns**

Use a locally scoped integer PRNG such as Mulberry32. Generate event time from sixteenth-note indices, choose notes only from the profile scale, and use profile ranges and textures. Generate KICK from the profile pattern, BASS below LEAD, and sparse FX. Never call `Math.random()` inside this module.

- [ ] **Step 4: Implement targeted refinement and verify it does not regress unrelated tracks**

For `off_grid`, quantize only the named track. For `out_of_scale`, map the named notes to the closest scale degree. For `role_range`, transpose into the profile register. For density issues, add or remove evenly distributed events. For boundary crowding, move only boundary events inward by one grid. For genre mismatch, repair the profile's required KICK pattern.

Run: `npm run test:run -- src/ai/localLoopGenerator.test.ts`

Expected: PASS.

- [ ] **Step 5: Commit**

```powershell
git add src/ai/localLoopGenerator.ts src/ai/localLoopGenerator.test.ts
git commit -m "feat: generate and refine deterministic loops"
```

### Task 5: Coordinate bounded selection and variation acceptance

**Files:**
- Create: `src/ai/qualityLoop.ts`
- Create: `src/ai/qualityLoop.test.ts`
- Create: `src/ai/qualityVariation.ts`
- Create: `src/ai/qualityVariation.test.ts`

**Interfaces:**
- Consumes: Tasks 2–4 plus `melodyEventSchema` patterns from `src/ai/validation.ts`.
- Produces: `runQualityLoop(input: GenerationInput): QualityLoopResult` and `acceptVariation(local: SelectedCandidate, rawVariation: unknown): VariationDecision`.

- [ ] **Step 1: Write failing bounded-pipeline tests**

```ts
it('selects a result no worse than every valid attempt', () => {
  const result = runQualityLoop({ genre: 'house', bpm: 128, scale: 'C Minor', loopBars: 4, seed: 7 })
  expect(result.selected.report.score).toBe(Math.max(...result.attempts.map((attempt) => attempt.report.score)))
  expect(result.attempts).toHaveLength(4)
})

it('stops early once a candidate reaches the threshold', () => {
  const result = runQualityLoop({ genre: 'ambient', bpm: 70, scale: 'Lydian', loopBars: 4, seed: 9 })
  expect(result.selected.report.score).toBeGreaterThanOrEqual(82)
  expect(result.attempts.length).toBeLessThanOrEqual(4)
})
```

- [ ] **Step 2: Run tests and confirm coordinator failure**

Run: `npm run test:run -- src/ai/qualityLoop.test.ts`

Expected: FAIL because `runQualityLoop` does not exist.

- [ ] **Step 3: Implement the four-attempt coordinator**

Create attempt zero from `generateCandidate`, evaluate it, refine the immediately preceding candidate only when it is below 82, and track every valid attempt. Select with a stable tie-breaker: higher score first, then earlier attempt. Return the attempts and selected result as immutable arrays/objects.

- [ ] **Step 4: Write failing variation-gate tests**

```ts
it('rejects malformed Gemini variation data', () => {
  expect(acceptVariation(localSelection(), { tracks: 'not-events' })).toMatchObject({ kind: 'rejected', reason: 'invalid' })
})

it('rejects a valid variation that scores lower than the local result', () => {
  expect(acceptVariation(localSelection(), lowQualityVariation())).toMatchObject({ kind: 'rejected', reason: 'lower_score' })
})

it('accepts an equal-or-better valid variation', () => {
  expect(acceptVariation(localSelection(), equalQualityVariation())).toMatchObject({ kind: 'accepted' })
})
```

- [ ] **Step 5: Implement variation parsing and acceptance**

Define a Zod schema for untrusted candidate variation data, use `safeParse`, evaluate parsed data with the same evaluator, and return a discriminated `VariationDecision`. Do not call Gemini from this module; it is a pure gate that allows UI code to retain local output on API failure.

- [ ] **Step 6: Run all pipeline tests**

Run: `npm run test:run -- src/ai/qualityLoop.test.ts src/ai/qualityVariation.test.ts`

Expected: PASS.

- [ ] **Step 7: Commit**

```powershell
git add src/ai/qualityLoop.ts src/ai/qualityLoop.test.ts src/ai/qualityVariation.ts src/ai/qualityVariation.test.ts
git commit -m "feat: select quality loops and gate variations"
```

### Task 6: Integrate local quality loops into the loop station

**Files:**
- Modify: `src/ProDJStation.tsx`
- Modify: `src/ai/genrePresets.ts`
- Create: `src/ai/qualityLoop.integration.test.ts`

**Interfaces:**
- Consumes: `runQualityLoop` and accepted variation result from Task 5.
- Produces: automatic track events derived from `selected.candidate.tracks`, and local genre setups without requiring an API key.

- [ ] **Step 1: Write a failing adapter test**

Extract a pure adapter from `ProDJStation.tsx` into the smallest appropriate AI module if required by testability. Test that it preserves track IDs, event time, note, velocity, and texture:

```ts
it('adapts every selected quality-loop event to the station event shape', () => {
  const result = runQualityLoop({ genre: 'trap', bpm: 140, scale: 'Phrygian', loopBars: 4, seed: 11 })
  const stationEvents = toStationTracks(result.selected.candidate)
  expect(stationEvents.KICK).toEqual(result.selected.candidate.tracks.KICK)
  expect(stationEvents.BASS.every((event) => event.texture === 'rubber')).toBe(true)
})
```

- [ ] **Step 2: Run the test and verify missing adapter failure**

Run: `npm run test:run -- src/ai/qualityLoop.integration.test.ts`

Expected: FAIL because `toStationTracks` does not exist.

- [ ] **Step 3: Replace Auto Match's ad-hoc random event construction**

Call `runQualityLoop` with the selected genre or a default House-like profile. Copy the selected events into each `TrackManager`, call its existing `commitLoop(true, bpm)`, and keep `smartFill()` only for visual barrier placement. Do not alter manual recording logic.

- [ ] **Step 4: Make genre presets local-first**

Change `handleGenrePreset` so it no longer requires an API key for the baseline setup. Build the local selected candidate, construct barriers from the existing profile-style visual helper, and optionally offer Gemini variation only when a key is configured. Apply the variation only through the Task 5 acceptance gate.

- [ ] **Step 5: Run integration and repository verification**

Run: `npm run test:run`

Expected: PASS.

Run: `npm run lint`

Expected: PASS.

Run: `npm run build`

Expected: PASS.

- [ ] **Step 6: Commit**

```powershell
git add src/ProDJStation.tsx src/ai/genrePresets.ts src/ai/qualityLoop.integration.test.ts
git commit -m "feat: apply quality loops in the station"
```

### Task 7: Record harness evidence

**Files:**
- Modify: `docs/harness/manifest.md`
- Modify: `docs/superpowers/specs/2026-07-14-genre-quality-loop-design.md`

**Interfaces:**
- Consumes: actual test command results from Tasks 1–6.
- Produces: dated verification and change-history records without API keys, seeds from private user data, or generated audio.

- [ ] **Step 1: Add a failing-documentation checklist assertion**

Use PowerShell to assert that the manifest names all three test layers:

```powershell
$text = Get-Content -Raw docs/harness/manifest.md
@('unit', 'genre scenario', 'pipeline') | ForEach-Object {
  if ($text -notmatch $_) { throw "Missing harness verification layer: $_" }
}
```

- [ ] **Step 2: Run it and verify it fails before documentation update**

Run the script above.

Expected: FAIL because the initial manifest does not yet name every implementation-level test layer.

- [ ] **Step 3: Update the harness and specification change logs**

Add the executed commands and their pass status, the deterministic scenario coverage, and a dated entry describing the local-first behavior. Do not include tokens, API keys, or private test payloads.

- [ ] **Step 4: Re-run documentation assertion and complete checks**

Run the PowerShell assertion, then:

```powershell
npm run test:run
npm run lint
npm run build
git diff --check
```

Expected: all commands PASS with no whitespace errors.

- [ ] **Step 5: Commit**

```powershell
git add docs/harness/manifest.md docs/superpowers/specs/2026-07-14-genre-quality-loop-design.md
git commit -m "docs: record quality loop verification"
```

## Plan self-review

- Spec coverage: Tasks 2–5 implement deterministic generation, per-genre criteria, quality scoring, bounded refinement, local fallback, and variation gating; Task 6 connects all automatic station paths; Task 7 retains harness evidence.
- Placeholder scan: no implementation placeholders, unspecified files, or generic testing steps remain.
- Type consistency: all downstream modules consume the `LoopCandidate`, `QualityIssue`, `QualityReport`, and selected-result contracts introduced in earlier tasks.
