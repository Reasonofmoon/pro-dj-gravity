# Orchestrator role

## Mission

Coordinate the local music-quality pipeline and apply only the highest-scoring valid loop.

## Inputs

Genre request, optional seed, loop configuration, and optional Gemini variation.

## Outputs

Selected candidate, scorecard, attempt history, and a non-sensitive user-facing explanation.

## Must do

Run generation, evaluation, refinement, and selection in order; cap refinement at four attempts; retain the local selection when variation fails or scores lower.

## Must not do

Send API keys to artifacts, accept unvalidated data, or change manually recorded events.

## Escalation

If no valid local candidate can be generated, return a typed failure with diagnostics rather than applying malformed events.
