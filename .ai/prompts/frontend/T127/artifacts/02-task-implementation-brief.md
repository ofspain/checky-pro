<!-- MODEL: Claude Opus 5.5 — Phase 2 (Task Implementation Brief). -->

# frontend · T127 · Phase 2 — Task Implementation Brief

## Task
**T127 — Stream reopens after renewal** (`tasks.md:234`; R59, L18).

## Purpose
Pin the two renewal orders T126 left implicit, and record what L18's cross-tab half still needs.

## Scope
- **In:** the named suite. No production change under OQ-T127-1 (a).
- **Out:**
  - wiring cross-tab renewal (FU-T127-1);
  - a proactive reopen of an open stream (OQ-T127-1 b).

## Files to Create
`features/notifications/streamReopensAfterRenewal.test.tsx`.

## Files NOT to Modify
- production, under (a);
- `spec/**`, `contracts/**`, `services/**`, and `infra/deploy/secrets/**`.

## Acceptance Criteria
AC1-AC4 as in 01.

## Constraints
- **The successful renewal is injected at the `accessToken.renew` seam**, as in T126.
- **Mutants live in production.** With no production change, the harness mutates T126's lines that these cases claim:
  the join, the reopen, and the token read anew.
- REACHED before every absence.

## Open Questions
OQ-T127-1 (owner); (a) is proposed. FU-T127-1 belongs to task 33.
