# Genre-aware music quality loop

## Objective

Make Anglerfish produce listenable, repeatable loops without requiring Gemini. Each supported genre has its own musical targets. Gemini may propose a variation, but it can never replace a higher-quality local result.

## Scope

The loop applies to automated generation paths: genre presets, Auto Match Rhythm, and One-Click Remix. Manual ball collisions and manually recorded events remain under the user's control and are not rewritten.

## Architecture

The feature is a deterministic `Generate -> Evaluate -> Refine -> Select` pipeline:

1. A genre profile supplies BPM bounds, scale preferences, desired track density, note ranges, rhythm constraints, and scoring weights.
2. A seeded local generator creates a candidate event set for KICK, BASS, LEAD, and FX.
3. A pure evaluator scores the candidate from 0 to 100 and reports structured issues.
4. A targeted refiner changes only the tracks or events named by those issues.
5. The pipeline runs at most four attempts and selects the highest-scoring candidate. It accepts a candidate early when it reaches 82 points.
6. When Gemini is enabled, it can return a variation of the selected candidate. The variation is parsed, validated, and evaluated; it is used only when its score is at least the local candidate's score.

The generator receives an explicit seed. The same genre, seed, BPM, scale, and loop length always produce the same events. Random UI behaviours stay outside this pipeline.

## Quality model

The evaluator returns a total score, category scores, and a deduplicated list of issue codes. Category weights are supplied by the genre profile.

| Category | What is checked |
| --- | --- |
| Timing | Every event lies on the sixteenth-note grid and within the loop duration. |
| Harmony | Notes belong to the active scale; strong beats favour the tonic or genre-appropriate chord tones. |
| Track roles | KICK uses a low, stable rhythmic role; BASS stays low; LEAD occupies mid/high notes; FX remains sparse. |
| Density and balance | Each active track stays in its genre-specific event range; no track dominates the arrangement. |
| Loop continuity | Events do not create an overly dense collision at the loop boundary. |
| Genre fit | BPM, texture choices, rhythmic pattern, syncopation, and spaciousness match the selected genre. |

Initial genre profiles cover Lo-Fi Hip Hop, Ambient, House, Trap, Jazz, Drum & Bass, and Classical. House rewards a regular kick and danceable density; Ambient rewards sparse, spacious arrangements; Jazz rewards controlled syncopation and melodic variety.

## Refinement rules

The refiner operates only on evaluator issue codes. Examples include adding a downbeat KICK when its density is too low, moving BASS notes to the lower register, reducing excessive FX hits, quantizing off-grid events, replacing out-of-scale notes, and spreading events away from the loop boundary. It never makes unbounded retries and never mutates the original candidate.

If no candidate reaches the threshold, the highest-scoring valid candidate is applied along with a concise local explanation. If a candidate cannot be validated, it is discarded instead of being repaired implicitly.

## Failure handling

Local generation has no network dependency. Gemini failures, malformed responses, schema failures, and lower-scoring variations all preserve the selected local candidate. The UI reports a non-blocking variation failure only when the user explicitly requested a Gemini variation.

## Public/private boundary

The quality pipeline receives only musical configuration and event data. API keys remain inside the existing Gemini client boundary, are never written to harness artifacts, and are never needed for local tests.

## Verification

Tests must run without audio output, a browser canvas, network access, or Gemini credentials.

1. Unit tests prove timing, scale, register, density, role, and loop-boundary diagnostics.
2. Genre scenarios prove all supported genres generate valid, deterministic candidates that meet the quality threshold or select the best valid fallback.
3. Pipeline tests prove successive refinement never lowers the selected score and stops after four attempts.
4. Variation tests prove malformed or lower-scoring Gemini candidates are rejected and an equal-or-better valid variation is accepted.
5. Existing TypeScript, lint, and production build commands remain green.

## Acceptance criteria

- Local automatic generation always returns a valid structured loop for every supported genre.
- Re-running a scenario with the same seed returns identical events and score.
- A chosen result is never lower-scoring than an earlier valid candidate in the same run.
- Gemini is optional and cannot degrade local musical quality.
- All quality rules are covered by executable tests.

## Change history

| Date | Change | Reason |
| --- | --- | --- |
| 2026-07-14 | Initial approved design | Add a genre-aware, deterministic quality loop with optional Gemini variations. |
