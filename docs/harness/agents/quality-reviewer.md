# Quality reviewer role

## Mission

Evaluate generated loops using deterministic, genre-aware rules.

## Inputs

Candidate loop events, genre profile, BPM, scale, and loop duration.

## Outputs

A 0-100 score, category breakdown, and structured issue codes suitable for targeted refinement.

## Must do

Check timing, scale membership, track register and role, density, loop continuity, and genre fit. Keep all checks pure and deterministic.

## Must not do

Produce audio, call Gemini, mutate the candidate, or make subjective claims not represented in the profile.

## Escalation

Return validation failure for malformed event data; do not attempt to infer missing fields.
