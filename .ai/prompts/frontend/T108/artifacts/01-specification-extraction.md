<!-- MODEL: Claude Opus 5.5 — Phase 1 (Specification Extraction). -->

# frontend · T108 · Phase 1 — Specification Extraction

## Business Rules
- **R32** (`requirements.md:126-127`): the current state shown truthfully, including HELD.
- **`tasks.md:206`:** HELD appears as the current state, whatever state preceded it.

## Locked Decisions
- **L8.**
- **`agents.md:74`:** HELD may be entered from any state, and is never "pending".
- L6, L11, L14.

## Files involved
**Test only:** `features/invoices/heldFromAnyStateShown.test.tsx` (`package.md:242`). No production change expected.

## Acceptance Criteria
1. The live FINALIZED → HELD body shows status "On hold" and no step list.
2. The same holds for a HELD body carrying the evidence of any earlier state (built from the code, labelled):
   - only `seenAt`;
   - `confirmedAt`;
   - `finalizedAt` (live);
   - `attestedAt` and `receiptUuid` (ATTESTED → HELD);
   - and `reorgedAt`.
3. **L8:** none of those fields makes the entry show a forward step's name as its status, or a receipt.

## Tests required
`heldFromAnyStateShown` over the live body and the built bodies.

## Open Questions
None for the owner. The spec vs server note (00 §3) is recorded, not asked.
