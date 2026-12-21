<!-- MODEL: Claude Opus 5.5 — Phase 2 (Task Implementation Brief). -->

# frontend · T125 · Phase 2 — Task Implementation Brief

## Task
**T125 — No duplicates on resume** (`tasks.md:232`; R35).

## Purpose
After a dropped stream comes back, the person sees what they missed, each item once.

## Scope
- **In:**
  - the resume re-read;
  - the id-keyed merge and where the missed items go;
  - a failed re-read;
  - the named suite.
- **Out:**
  - removing items read elsewhere;
  - a backend `Last-Event-ID`;
  - renewal (T127).

## Files to Modify
- `NotificationsScreen.tsx`
- the call census, if it counts reads per file
- any measured pin, with none loosened

## Files to Create
`features/notifications/notificationsReconnectWithoutDuplicates.test.tsx`.

## Files NOT to Modify
`spec/**`, `contracts/**`, `services/**`, `notificationStream.ts` (unless a pin forces it), and
`infra/deploy/secrets/**`.

## Acceptance Criteria
AC1-AC7 as in 01. The defaults are OQ-T125-1 (a) and OQ-T125-2 (a).

## Constraints
- **The measured copies are fixtures.** The stream and unread copies of `f7116b0a-…`, with their different
  `createdAt`, are used verbatim.
- Fake timers as in T124.
- REACHED before every absence.

## Open Questions
OQ-T125-1 and OQ-T125-2 (owner); (a) is proposed for both.
