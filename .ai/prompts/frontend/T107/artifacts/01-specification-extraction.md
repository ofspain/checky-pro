<!-- MODEL: Claude Opus 5.5 — Phase 1 (Specification Extraction). -->

# frontend · T107 · Phase 1 — Specification Extraction

## Business Rules
- **R32** (`requirements.md:126-127`): the current state shown truthfully, including `SEEN → WATCHING`.
- **`tasks.md:205`:** the second backward move is shown as it happened.

## Locked Decisions
- **L8:** shown as they occur.
- **`agents.md:74`:** `SEEN → WATCHING` is a reorg reversal.
- L6, L11, L14 as before.

## Files involved
**Test only:** `features/invoices/reorgSeenToWatchingShownTruthfully.test.tsx` (`package.md:241`). **No production
change expected:** T106 renders it.

## Acceptance Criteria
1. A payment moved back from SEEN to WATCHING shows status "Watching", WATCHING as the only marked step, and the
   moved-back line with `reorgedAt`.
2. **L8:** its kept `seenAt` does not mark SEEN, and no step after WATCHING is reached; the `seenAt` time is not shown.
3. The line does not depend on `confirmedAt`, which this reversal leaves null.

## Tests required
`reorgSeenToWatchingShownTruthfully` on the live WATCHING body.

## Open Questions
None for the owner. Re-payment after a reorg is unmeasured (00 §2) and out of scope.
