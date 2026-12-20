<!-- MODEL: Claude Opus 5.5 — Phase 2 (Task Implementation Brief). -->

# frontend · T119 · Phase 2 — Task Implementation Brief

## Task
**T119 — Unknown token condition**, as restated: the state and `confirmations` shown truthfully (`tasks.md:220`,
`:181`; R39).

## Purpose
A merchant watching a payment arrive sees how many confirmations the chain has given it, and is never told something
the server's reset invented.

## Scope
- **In:**
  - read `confirmations`;
  - a "Confirmations" field on the entry, before finality;
  - the named suite.
- **Out:**
  - a "required" count (T120);
  - FU-T119-1, the backend fix;
  - any unknown-token UI, which the MVP has no condition for.

## Inputs
The VERBATIM live bodies (00 §3), cited from the T105, T106 and T108 suites.

## Files to Modify
- `InvoiceDetailScreen.tsx`
- `i18n/catalogue.ts`
- the key pin
- any T105-T116 pin that lists an entry's field labels exactly: T105's `statusOf` expects a single `dt`. Each change is
  recorded, and none is loosened.

## Files to Create
`features/invoices/unknownTokenAndConfirmationCountShownTruthfully.test.tsx`.

## Files NOT to Modify
`spec/**`, `contracts/**`, `services/**`, and `infra/deploy/secrets/**`.

## Acceptance Criteria
AC1-AC5 as in 01. The default is OQ-T119-1 (a).

## Constraints
- The count is rendered as the integer's own digits, with no `Number` formatting that could localise it. R37 does not
  apply, because this is not an amount, but it is kept exact.
- The announcement (T110) is unchanged: it announces status changes, not counts.
- **REACHED:** each absence case asserts its status words first.

## Open Questions
OQ-T119-1 (owner); (a) is proposed. FU-T119-1 is backend.
