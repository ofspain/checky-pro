<!-- MODEL: Claude Opus 5.5 — Phase 1 (Specification Extraction). -->

# frontend · T113 · Phase 1 — Specification Extraction

## Business Rules
- **R33** (`requirements.md:128-129`): at FINALIZED the SPA shows "finalized, receipt pending".
- **`tasks.md:214`.**

## Locked Decisions
- **`agents.md:75`**: FINALIZED is shown as "finalized, receipt pending".

## Files involved
**Test only.** `features/invoices/finalizedShowsReceiptPendingCopy.test.tsx` (`package.md:245`).

## Acceptance Criteria
1. The phrase quoted in R33, and the phrase quoted in `agents.md:75`, are each read from the file. They agree with
   each other, and `paymentState.finalizedStatus` equals them in sentence case: the first letter is capitalised and
   nothing else changes.
2. The live FINALIZED body renders exactly those words as its status, a single status line.
3. The record.

## Open Questions
None for the owner.
