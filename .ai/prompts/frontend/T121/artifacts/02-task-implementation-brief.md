<!-- MODEL: Claude Opus 5.5 — Phase 2 (Task Implementation Brief). -->

# frontend · T121 · Phase 2 — Task Implementation Brief

## Task
**T121 — Address-poisoning warning on payment** (`tasks.md:225`, `:183`; R55).

## Purpose
A merchant is told, on the payment itself, when the server suspects that the sender's address imitates an earlier one.

## Scope
- **In:**
  - read the flag;
  - the warning on the payment entry;
  - the named suite.
- **Out:**
  - the receipt view (T122);
  - FU-T121-1, the backend fix;
  - any client-side address comparison.

## Inputs
- The live bodies from T105-T120, all unflagged (`addressPoisoningFlag: false`).
- **Built** flagged copies of the FINALIZED, ATTESTED and HELD bodies, labelled with FU-T121-1.

## Files to Modify
- `InvoiceDetailScreen.tsx`
- `i18n/catalogue.ts`
- the key pin
- any pin that an extra entry line breaks, measured by the whole-suite run, with none loosened

## Files to Create
`features/invoices/addressPoisoningFlagShowsWarningOnPaymentAndReceipt.test.tsx`.

## Files NOT to Modify
`spec/**`, `contracts/**`, `services/**`, and `infra/deploy/secrets/**`.

## Acceptance Criteria
AC1-AC6 as in 01. The default is OQ-T121-1 (a).

## Constraints
- **REACHED** before every absence.
- **Text nodes are joined apart** in any word scan (the T120 lesson).
- The warning is inside **its own payment's entry**: AC5 asserts which entry holds it, not that the screen has it.

## Open Questions
OQ-T121-1 (owner); (a) is proposed. FU-T121-1 is backend.
