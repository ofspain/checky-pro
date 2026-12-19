<!-- MODEL: Claude Opus 5.5 — Phase 1 (Specification Extraction). -->

# frontend · T109 · Phase 1 — Specification Extraction

## Business Rules
- **R32**, and `tasks.md:207`: HELD is never labelled pending.

## Locked Decisions
- **L8.**
- **`agents.md:76`:** "`HELD` is never labelled 'pending'".

## Files involved
**Test only:** `features/invoices/heldNeverLabelledPending.test.tsx` (`package.md:243`).

## Acceptance Criteria
1. The live HELD invoice with its HELD payment: the whole rendered screen, live region included, contains no
   /pending/i. It shows "On hold" twice (invoice state and payment status).
2. Among `paymentState.*` and `invoice.*` values, only `paymentState.finalizedStatus` matches /pending/i.
3. The record.

## Tests required
`heldNeverLabelledPending`.

## Open Questions
None for the owner. Synonyms ("awaiting", "processing") are not in the spec's wording and are not asserted.
