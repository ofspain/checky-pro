<!-- MODEL: Claude Opus 5.5 — Phase 2 (Task Implementation Brief). -->

# frontend · T126 · Phase 2 — Task Implementation Brief

## Task
**T126 — Stream auth without token in URL** (`tasks.md:233`; R59, L6).

## Purpose
The live stream ends the way every other call does when the session expires: it renews once per tab, and reopens or
signs the tab out cleanly. It never carries the token anywhere but the header.

## Scope
- **In:**
  - the stream's 401 → boundary renewal;
  - reopen after success;
  - clean re-auth after failure;
  - the URL guarantee on every open;
  - the named suite.
- **Out:**
  - building silent re-auth;
  - a sibling tab's renewal (L18), which is **T127**.

## Files to Modify
- `NotificationsScreen.tsx`
- `catalogue.ts`, only if `notifications.stopped` becomes unreachable (it is removed under OQ-T126-1 (a), with the key
  pin)
- T124's 401 cases, re-pinned
- any measured pin

## Files to Create
`features/notifications/streamNeverPlacesTokenInUrlAndReopensAfterRenewal.test.tsx`.

## Files NOT to Modify
`spec/**`, `contracts/**`, `services/**`, `auth/accessToken.ts` (the seam stays a seam), `api/sessionBoundary.ts`,
and `infra/deploy/secrets/**`.

## Acceptance Criteria
AC1-AC6 as in 01. The defaults are OQ-T126-1 (a) and OQ-T126-2 (a).

## Constraints
- **A resolving renewal is injected through the tokens seam, in the test only.** Production keeps rejecting.
- The measured 401 (with the challenge header) is a fixture.
- Fake timers as in T124.
- REACHED before every absence.

## Open Questions
OQ-T126-1 and OQ-T126-2 (owner); (a) is proposed for both.
