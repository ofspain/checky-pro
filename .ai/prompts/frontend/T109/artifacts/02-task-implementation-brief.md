<!-- MODEL: Claude Opus 5.5 — Phase 2 (Task Implementation Brief). -->

# frontend · T109 · Phase 2 — Task Implementation Brief

## Task
**T109 — HELD never called pending** (`tasks.md:207`, R32, L8).

## Purpose
A merchant with a held payment is never told it is pending. That could suggest it will clear by itself.

## Scope
**In:** a named suite for the two gaps (00 §2). **Out:** what 00 §1's five cases already assert, which are cited
rather than restated; HELD's neutral copy (T111). **No production change** expected; a failing case's fix is in
`InvoiceDetailScreen.tsx` or `catalogue.ts` only.

## Inputs
T108's live HELD invoice and HELD payment, verbatim.

## Files to Create
`features/invoices/heldNeverLabelledPending.test.tsx`.

## Files NOT to Modify
`spec/**`, `contracts/**`, `services/**`.

## Acceptance Criteria
1. **The whole detail screen** for the live pair:
   - REACHED: "On hold" appears exactly twice, once as the invoice's state and once as the payment's status;
   - `document.body.textContent` has no /pending/i;
   - no `aria-label` or `title` attribute in the screen has it either.
2. **The catalogue:** the set of `invoice.*`, `invoices.*` and `paymentState.*` keys whose value matches
   /pending/i is exactly `['paymentState.finalizedStatus']`.
3. The record.

## Constraints
No second request. No restating 00 §1's cases.

## Open Questions
None for the owner.
