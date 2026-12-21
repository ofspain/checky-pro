<!-- MODEL: Claude Opus 5.5 — Phase 2 (Task Implementation Brief). -->

# frontend · T124 · Phase 2 — Task Implementation Brief

## Task
**T124 — Reconnecting state** (`tasks.md:231`; R35).

## Purpose
When the live connection drops, the person is told, and the screen keeps trying until it is back, without a reload.

## Scope
- **In:**
  - the reader's end result;
  - the reconnecting line and the stopped line;
  - the reopen schedule;
  - the named suite.
- **Out:**
  - resume without duplicates (T125): re-reading the unread list on reconnect is T125's;
  - renewal on 401 (T127);
  - FU-T124-1, the backend fix.

## Inputs
The measured drop signatures (00 §3): a 502 response, a `read()` rejection, and a 401.

## Files to Modify
- `notificationStream.ts`
- `NotificationsScreen.tsx`
- `catalogue.ts`
- the key pin
- T123's AC4 non-200 cases, which now also assert the returned result
- any other pin, measured, with none loosened

## Files to Create
`features/notifications/streamDropShowsReconnectingState.test.tsx`.

## Files NOT to Modify
`spec/**`, `contracts/**`, `services/**`, and `infra/deploy/secrets/**`.

## Acceptance Criteria
AC1-AC7 as in 01. The defaults are OQ-T124-1 (a) and OQ-T124-2 (a).

## Constraints
- **The schedule is driven by fake timers** in the suite. A real wait is never asserted.
- **Each reopen is one request.** No two streams are ever open at once.
- **No state is set after unmount**, including from a timer.
- REACHED before every absence.

## Open Questions
OQ-T124-1 and OQ-T124-2 (owner); (a) is proposed for both. FU-T124-1 is backend.
