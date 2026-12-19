<!-- MODEL: Claude Opus 5.5 — Phase 1 (Specification Extraction). -->

# frontend · T105 · Phase 1 — Specification Extraction

## Business Rules
- **R32** (`requirements.md:126`): when a payment moves through the verification state machine, the SPA shows the current
  state truthfully (the reorg reversals and HELD are T106-T109).
- **`tasks.md:202`:** the payment view shows CREATED, WATCHING, SEEN, CONFIRMING, FINALIZED, ATTESTED in that order.

## Locked Decisions
- **L8** (`design.md:42`): states are shown as they occur; HELD from any state; a receipt only from ATTESTED.
- **L6:** generated client only.
- **L11:** copy in the catalogue.
- **L14:** no new route (§4c).
- **`agents.md:73-76`:** the forward path is `CREATED → WATCHING → SEEN → CONFIRMING → FINALIZED → ATTESTED`;
  FINALIZED reads "finalized, receipt pending"; HELD is never "pending".

## Files involved
- **Read and extend:** `features/invoices/InvoiceDetailScreen.tsx` (`readPayments`, the payments section) and `i18n/catalogue.ts`.
- **New:** the named suite `paymentForwardPathRendersInOrder` (`package.md` §8, mapped to R32).

## Dependencies
- `listInvoicePayments` (`payments.yaml:75-101`); `PaymentResponse.state` enum
  `[CREATED, WATCHING, SEEN, CONFIRMING, FINALIZED, ATTESTED, HELD]` (`:374`); `createPaymentsApi`.

## Acceptance Criteria
1. **R32:** each payment of the invoice is shown with its current state, by name, from the server's `state`.
2. **`tasks.md:202`:** the six forward-path states appear in the stated order.
3. **L8 / `agents.md:75`:** FINALIZED reads as "finalized, receipt pending".
4. **L8:** nothing is shown as having occurred that the payment does not say occurred.

## Tests required
- `paymentForwardPathRendersInOrder`: every forward state, the order, the current state marked, and FINALIZED's wording.
- Boundaries: an unknown or absent `state`; no payments; the payments read failing (T100's line, unchanged).

## Open Questions
- **OQ-T105-1 (design, to Phase 3/4):** what "shows … in that order" renders. Measured: a real payment goes
  SEEN → FINALIZED → ATTESTED, and the API carries only the current state (00 §5). Showing a fixed six-step path with
  every step before the current one marked done would claim WATCHING and CONFIRMING occurred, which contradicts L8.
- **FU-T105-1 (backend):** CONFIRMING never entered, `confirmations` frozen, `amount` `"0"` before finality. Not a
  blocker for this task.
