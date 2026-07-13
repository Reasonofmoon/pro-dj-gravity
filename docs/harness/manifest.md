# Anglerfish music-quality harness

## Trigger

Run this harness for requests involving automatic loop generation, genre presets, rhythm generation, remix quality, Gemini musical variations, or a regression in how generated music sounds.

## Architecture

Generate-Verify is the primary pattern. A local builder creates deterministic candidates; a QA evaluator scores them; a targeted refiner uses the evaluator's issue codes; the coordinator selects the best result. Gemini is a constrained optional variation source.

## Inputs and outputs

| Phase | Input | Output |
| --- | --- | --- |
| Profile | Genre, BPM/scale/loop length, seed | Genre quality profile |
| Generate | Profile and seed | Candidate events per track |
| Verify | Candidate and profile | Scorecard and issue codes |
| Refine | Candidate and issue codes | New candidate, up to four attempts |
| Select | Valid candidates | Highest-scoring candidate |
| Optional vary | Selected candidate and Gemini output | Accepted equal-or-better variation, or original |

## Required checks

- Determinism: same inputs produce the same selected result.
- Validity: all event data conforms to the shared schema.
- Quality: evaluator score and issue codes match the genre profile.
- Monotonic selection: the final result is not worse than any earlier valid candidate.
- Resilience: Gemini is unavailable, invalid, or worse without affecting local generation.
- Repository gates: `npm run lint` and `npm run build` pass.

## Change loop

When a user reports an unpleasant generated result, add a minimal reproducible seed and genre scenario first. Encode the complaint as an evaluator issue or profile adjustment, add a regression test, then modify generation/refinement. Avoid tuning solely to one seed.

## Change history

| Date | Change | Reason |
| --- | --- | --- |
| 2026-07-14 | Created harness | Approved genre-aware quality-loop design. |
