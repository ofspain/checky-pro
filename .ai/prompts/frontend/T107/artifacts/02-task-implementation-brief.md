<!-- MODEL: Claude Opus 5.5 — Phase 2 (Task Implementation Brief). -->

# frontend · T107 · Phase 2 — Task Implementation Brief

## Task
**T107 — Reorg SEEN to WATCHING** (`tasks.md:205`, R32, L8).

## Purpose
A merchant whose payment was set back from Seen to Watching by a reorganisation sees it now stands at Watching, that
it moved back, and when. Nothing suggests it is still Seen.

## Scope
**In:** a named suite pinning the SEEN → WATCHING reversal on the live body. **No production change**: T106's
`PaymentEntry` renders it. If a case fails, the fix is in scope.

**Out:** re-payment after a reorg (unmeasured, 00 §2); HELD (T108-T109); live updates (T110).

## Business Rules / Locked Decisions
R32; L6, L8, L11, L14; `agents.md:74`.

## Inputs
T106's live SEEN → WATCHING body (`reorgedAt` 19:16:00.794276Z, `seenAt` 19:15:44.662809Z), labelled as captured.

## Outputs
None new.

## Files to Create
`features/invoices/reorgSeenToWatchingShownTruthfully.test.tsx`.

## Files NOT to Modify
`spec/**`, `contracts/**`, `services/**`; production files unless a case fails.

## Acceptance Criteria
1. Status "Watching"; only step 1 (WATCHING) marked; the moved-back line's `<time dateTime>` equals `reorgedAt`.
2. **L8:** no `<time>` carries `seenAt` (the only time shown is `reorgedAt`), and SEEN is not marked.
3. With `confirmedAt` null (as sent), the line shows; it is not gated on `confirmedAt`.
4. The `tasks.md` record.

## Constraints
- **Do not restate T106's cases.** T106's `SEEN -> WATCHING (live)` case is cited; T107's cases are the
  WATCHING-specific claims above (AC2-AC3).
- No second request.

## Open Questions
None for the owner.
