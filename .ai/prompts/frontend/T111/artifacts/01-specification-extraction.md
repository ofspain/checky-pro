<!-- MODEL: Claude Opus 5.5 — Phase 1 (Specification Extraction). -->

# frontend · T111 · Phase 1 — Specification Extraction

## Business Rules
- **R56** (`requirements.md:145-147`): a payment HELD before attestation by a compliance block shows a neutral "on
  hold, no receipt issued" state that reveals no compliance reason.
- **`tasks.md:209`.**

## Locked Decisions
- **L8.**
- **`agents.md:74-76`**: HELD from any state, never "pending".

## Files involved
`InvoiceDetailScreen.tsx` (the reader reads `receiptUuid`; the status words for HELD), `paymentState.ts`,
`catalogue.ts`; the older suites in 00 §4. New: `heldWithoutReceiptShowsNeutralCopyRevealingNoReason`.

## Acceptance Criteria
1. HELD with `receiptUuid` null or absent shows the neutral no-receipt state.
2. **Neutral:**
   - no compliance reason, nor any word that implies one ("blocked", "sanction", "screening", "compliance", "risk",
     "flag");
   - no sender address;
   - never "pending" (T109).
3. HELD with `receiptUuid` set is unchanged here (T115).

## Open Questions
- **OQ-T111-1 (owner):** the shape of the words. See 02.
