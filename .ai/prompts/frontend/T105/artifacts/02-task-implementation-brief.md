<!-- MODEL: Claude Opus 5.5 — Phase 2 (Task Implementation Brief). -->

# frontend · T105 · Phase 2 — Task Implementation Brief

## Task
**T105 — Forward path order** (`tasks.md:202`, R32, L8).

## Purpose
A merchant sees where each payment stands on the verification state machine's forward path.

## Scope
**In:**
- the invoice detail screen's payments section: each payment, its current state by name, and the forward path
  `CREATED → WATCHING → SEEN → CONFIRMING → FINALIZED → ATTESTED` shown in that order with the payment's position on it;
- FINALIZED worded "finalized, receipt pending".

**Out:**
- reorg reversals (T106-T107), HELD (T108-T109, T111) and live updates (T110);
- receipts (R33-R34);
- `/app/payments` (no list endpoint);
- confirmations display (frozen server-side, FU-T105-1).

## Business Rules
- **R32:** show the current state truthfully.
- **`tasks.md:202`:** the six forward states in order.

## Locked Decisions
L6, L8, L11, L14; `agents.md:73-76`.

## Dependencies
`listInvoicePayments` via `createPaymentsApi`; `PaymentResponse` (`state`, `paymentUuid`, the per-state timestamps).

## Inputs
`GET /api/v1/invoices/{uuid}/payments`, already read by the detail screen (one read; no second request).

## Outputs
The payments section: per payment, an ordered list of the six forward states with the current one marked.

## State Changes
None.

## Files to Create
`features/invoices/paymentForwardPathRendersInOrder.test.tsx`; possibly a `PaymentState` view module under `features/invoices/`.

## Files to Modify
`InvoiceDetailScreen.tsx` (`readPayments` keeps `paymentUuid` and `state`; the section); `catalogue.ts`; the
key-set and other pins the change trips.

## Files NOT to Modify
`spec/**`, `contracts/**`, `services/**`, `api/client.ts`, `routes.tsx` (no route).

## Acceptance Criteria
1. **R32:** every payment is shown with its server `state` by name.
2. **`tasks.md:202`:** the six forward states render in exactly the order above.
3. **L8:** the current state is marked; no state is marked as having occurred that the payment does not attest (OQ-T105-1).
4. **`agents.md:75`:** FINALIZED reads "finalized, receipt pending".
5. A payment whose `state` is HELD or not one of the six is shown without a forward-path position. HELD's own
   rendering is T108's.

## Required Tests
`paymentForwardPathRendersInOrder` on live SEEN and ATTESTED bodies plus a case for each forward state; the boundaries
in 01; T100-T103 stay green.

## Constraints
- No second payments request.
- The payments read failing keeps T100's line.
- No `Number` on amounts (unchanged).
- A shape the reader cannot read drops the payment (T100's pattern), not the screen.

## Open Questions
- **OQ-T105-1 (owner, at Phase 4): how the path marks progress.** Options:
  - **(a)** mark only the CURRENT step; the other five are plain;
  - **(b)** also mark a step "reached" only when its timestamp exists (`seenAt`, `confirmedAt`, `finalizedAt`,
    `attestedAt`; CREATED and WATCHING have none);
  - **(c)** mark every step before the current one as done.
  Measured: (c) would show WATCHING and CONFIRMING as done for a payment the server says went SEEN → FINALIZED (00 §5),
  which contradicts L8. Proposed: **(a)**, the only option that claims nothing the server did not say.
- **FU-T105-1 (backend):** CONFIRMING never entered; `confirmations` frozen after SEEN and 0 after FINALIZED; `amount`
  `"0"` before finality, against the contract. Not a blocker.
