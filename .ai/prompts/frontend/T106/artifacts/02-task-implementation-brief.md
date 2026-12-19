<!-- MODEL: Claude Opus 5.5 — Phase 2 (Task Implementation Brief). -->

# frontend · T106 · Phase 2 — Task Implementation Brief

## Task
**T106 — Reorg CONFIRMING to SEEN** (`tasks.md:203`, R32, L8).

## Purpose
A merchant whose payment was set back by a chain reorganisation sees that it was, and where it now stands.

## Scope
**In:** the payments section shows, for a payment whose `reorgedAt` is set, a line saying it moved back after a chain
reorganisation, with when it happened. T105's path still marks only the current step.

**Out:**
- SEEN → WATCHING (T107), though the same line will serve it;
- HELD (T108+);
- live updates (T110);
- the backend race (FU-T105-1).

## Business Rules
- **R32:** reorg reversals shown truthfully.
- **`tasks.md:203`:** the backward move as it happened.

## Locked Decisions
L6, L8, L11, L14; `agents.md:73-74`.

## Dependencies
`PaymentResponse.reorgedAt`, `state`; `Timestamp`; `PaymentEntry`.

## Inputs
The existing payments read. No new request.

## Outputs
Per payment with `reorgedAt` set, a "Moved back" field (proposed copy: "Moved back after a chain reorganisation"),
with the time as a `Timestamp`.

## State Changes
None.

## Files to Create
`features/invoices/stateMachineShowsReorgReversalsTruthfully.test.tsx`.

## Files to Modify
`InvoiceDetailScreen.tsx` (the reader reads `reorgedAt`: a string or null, else the read fails; `PaymentEntry`);
`catalogue.ts`; the T105 suite and key pins where they assert an entry's exact fields.

## Files NOT to Modify
`spec/**`, `contracts/**`, `services/**` and `routes.tsx`.

## Acceptance Criteria
1. **R32:** a live-shaped CONFIRMING → SEEN body (the SEEN body, plus `confirmedAt` and `reorgedAt`, per 00 §2)
   shows status Seen, Seen as the current step, and the moved-back line with its time.
2. **L8:** `reorgedAt` null shows no such line.
3. **L8:** a reorged payment that has since moved forward still shows the line (the reversal happened). Its current
   step is its current state.
4. A `reorgedAt` that is neither a string nor null fails the whole read.

## Required Tests
`stateMachineShowsReorgReversalsTruthfully` on the measured SEEN → WATCHING body and a CONFIRMING → SEEN body built
from the code (00 §2), labelled as such; T105 green.

## Constraints
No inference beyond what the body says. No second request. Copy in the catalogue.

## Open Questions
- **OQ-T106-1 (owner, at Phase 4): does the line name the state it moved back FROM?**
  - **(a)** No. Say only that it moved back after a reorganisation, and when. Proposed: it claims nothing the body
    does not carry.
  - **(b)** Yes, "Moved back from Confirming". This is derived from the server's edge set
    (`PaymentStateMachine.java:42-43`: SEEN with `reorgedAt` can only come from CONFIRMING). The edge set is code,
    not contract; the contract's `PaymentResponse` names no previous state. And once the payment moves forward
    again, the derivation no longer holds: CONFIRMING with `reorgedAt` could have reversed from either edge on an
    earlier pass.
- **The live gap.** CONFIRMING → SEEN cannot be produced on the stack (FU-T105-1, the confirmation race). The test
  body for it is built from the code and labelled. The SEEN → WATCHING body is live.
