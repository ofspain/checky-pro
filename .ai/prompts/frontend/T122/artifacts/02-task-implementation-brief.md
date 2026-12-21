<!-- MODEL: Claude Opus 5.5 — Phase 2 (Task Implementation Brief). -->

# frontend · T122 · Phase 2 — Task Implementation Brief

## Task
**T122 — Address-poisoning warning on receipt** (`tasks.md:226`, `:183`; R55).

## Purpose
A merchant reading the signed receipt is warned, as on the payment, when the server flagged the sender's address.

## Scope
- **In:**
  - keep the payment's flag in `ReceiptScreen`'s status state;
  - show the T121 warning;
  - the named suite.
- **Out:**
  - any receipt-contract change;
  - FU-T121-1, the backend fix;
  - new copy (the defaults need none).

## Inputs
- The live receipt 72816a12, with payment 6d85fef6 and invoice ae7f6a21 (the T114 capture), unflagged.
- Its **built** flagged copy, and a built HELD one.

## Files to Modify
- `features/invoices/ReceiptScreen.tsx`
- any T114/T115 pin that an extra region line breaks, measured, with none loosened

## Files to Create
`features/invoices/addressPoisoningWarningOnReceipt.test.tsx`.

## Files NOT to Modify
`spec/**`, `contracts/**`, `services/**`, and `infra/deploy/secrets/**`.

## Acceptance Criteria
AC1-AC7 as in 01. The defaults are OQ-T122-1 (a) and OQ-T122-2 (a).

## Constraints
- REACHED before every absence.
- Text nodes are joined apart in any word scan.
- The warning is the catalogue's T121 value, never a copy of its words.

## Open Questions
OQ-T122-1 and OQ-T122-2 (owner); (a) is proposed for both.
