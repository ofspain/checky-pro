<!-- MODEL: Claude Opus 5.5 — Phase 2 (Task Implementation Brief). -->

# frontend · T112 · Phase 2 — Task Implementation Brief

## Task
**T112 — No receipt before attestation** (`tasks.md:212`, R33, L8).

## Purpose
A merchant is never shown a receipt for a payment that has not been attested.

## Scope
- **In:** a named suite guarding R33 on the invoice detail. It is written now so that T114's receipt view must pass it.
- **No production change:** none renders a receipt.
- **Out:**
  - the receipt view (T114);
  - a hold after attestation (T115);
  - the `receipts/:id` route's screen.

## Inputs
- The live SEEN, FINALIZED, WATCHING and HELD bodies (00 §3).
- Built CREATED and CONFIRMING bodies, labelled.
- For AC2, each body with a `receiptUuid` added (built, labelled as contract-violating).

## Files to Create
`features/invoices/receiptNotShownBeforeAttested.test.tsx`.

## Files NOT to Modify
`spec/**`, `contracts/**`, `services/**`, and production code.

## Acceptance Criteria
For each pre-ATTESTED state, the detail screen, at arrival and after one refresh:
1. requests nothing under `/api/v1/receipts/` (counted on the fetch mock);
2. has no `a[href*="receipts/"]`;
3. shows the `receiptUuid`, when the body carries one, in no text and no attribute.

REACHED first: the entry rendered its status. Plus the record.

## Constraints
- Do not restate T105's FINALIZED words or T111's HELD words; cite them.
- No second request beyond T110's refresh.

## Open Questions
None for the owner.
