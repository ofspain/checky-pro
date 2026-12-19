<!-- MODEL: Claude Opus 5.5 — Phase 1 (Specification Extraction). -->

# frontend · T106 · Phase 1 — Specification Extraction

## Business Rules
- **R32** (`requirements.md:126`): show the current state truthfully, **including reorg reversals (`CONFIRMING → SEEN`)**.
- **`tasks.md:203`:** the backward move is shown as it happened.

## Locked Decisions
- **L8:** states and reorg reversals are shown as they occur.
- **`agents.md:73-74`:** the reversals are `CONFIRMING → SEEN` and `SEEN → WATCHING`.
- L6, L11, L14 as T105.

## Files involved
`InvoiceDetailScreen.tsx`, `paymentState.ts` and `catalogue.ts`. New: the named suite
`stateMachineShowsReorgReversalsTruthfully` (`package.md` §8).

## Dependencies
`PaymentResponse.reorgedAt` (date-time, nullable), `.state`, `.confirmedAt`; `Timestamp`; T105's `PaymentEntry`.

## Acceptance Criteria
1. **R32/L8:** a payment moved back from CONFIRMING to SEEN shows SEEN as current, and shows that it moved back.
2. **L8:** nothing is shown as a reversal that the payment does not record. A payment with `reorgedAt` null shows
   no reversal.
3. The T105 behaviour is unchanged for every never-reorged payment.

## Tests required
`stateMachineShowsReorgReversalsTruthfully`: the reversal, its absence, and a reorged payment that has since moved
forward.

## Open Questions
- **OQ-T106-1 (design):** what "shown as it happened" renders. See 02.
- FU-T105-1, the cause now known (00 §2): not a blocker.
