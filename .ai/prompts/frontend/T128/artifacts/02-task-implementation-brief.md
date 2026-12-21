<!-- MODEL: Claude Opus 5.5 — Phase 2 (Task Implementation Brief). -->

# frontend · T128 · Phase 2 — Task Implementation Brief

## Task
**T128 — History is merchant-scoped** (`tasks.md:238`; R36).

## Purpose
The invoice list never shows a row that is not the signed-in merchant's.

## Scope
- **In:** the owner check in the list read; the named suite.
- **Out:** the export (T129); amounts (T130-T133); the invoice detail and receipt views; any server change.

## Files to Modify (OQ-T128-1 a)
- `features/invoices/InvoicesScreen.tsx`: `readInvoices` takes the expected owner.
- `auth/roles.ts`, or a sibling: read `sub` through the **existing** token decoder rather than a second one.
- Fixtures in the five invoice suites that render the list, where `sub` is `the-subject` and the row's owner is a UUID.
  Measure the exact set; loosen no assertion.

## Files to Create
`features/invoices/merchantSeesOnlyOwnHistory.test.tsx`.

## Files NOT to Modify
`spec/**`, `contracts/**`, `services/**`, `infra/deploy/secrets/**`.

## Acceptance Criteria
AC1-AC5 as in 01.

## Constraints
- **Which token?** Compare against the token held when the response is read. A renewal mid-read keeps the same `sub`.
- The failure says nothing about why (the existing "failed" line).
- The per-row audit runs on the named suite first, with hard limits (T127's `07-named-suite-audit.py`).
- REACHED before every absence.

## Open Questions
OQ-T128-1 (owner); (a) is proposed.
