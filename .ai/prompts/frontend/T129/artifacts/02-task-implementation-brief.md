<!-- MODEL: Claude Opus 5.5 — Phase 2 (Task Implementation Brief). -->

# frontend · T129 · Phase 2 — Task Implementation Brief

## Task
**T129 — Export is merchant-scoped** (`tasks.md:239`; R36).

## Purpose
A merchant can export their attested transactions for a range of days, and the request names nobody.

## Scope
- **In:** an export form on the invoices screen; the request; saving the file; the named suite.
- **Out:** any server or contract change; a new route; amount scaling as such (T130-T133).

## Files to Create
- `features/invoices/ExportForm.tsx`: two date fields and a submit, reporting status upward as `InvoiceCreateForm` does.
- `features/invoices/exportRequestScopedToMerchant.test.tsx`.

## Files to Modify
- `InvoicesScreen.tsx`: render the form; its lines join the one live region.
- `i18n/catalogue.ts`: its copy.
- Existing suites only where a measured count of fields or buttons on the screen moves.

## Files NOT to Modify
`spec/**`, `contracts/**`, `services/**`, `infra/deploy/secrets/**`.

## Constraints
- Dates are `YYYY-MM-DD` text, checked to be real days (no 30 February). The last instant is `T23:59:59.999999Z`: both ends
  are inclusive and Postgres keeps microseconds.
- The export and the create form are separate; one busy does not disable the other.
- `currentSubject()` may only be called from `InvoicesScreen.tsx` (T30's guard). If AC4's token check needs it here, that
  widens the owner's exception and must be asked. Comparing the token itself on arrival would refuse a same-merchant
  renewal. **Phase 3 is asked for a way that needs neither.**
- Harness in two capped worktrees; REACHED before every absence.

## Open Questions
OQ-T129-1 and OQ-T129-2 (owner); (a) is proposed for both.
