<!-- MODEL: Claude Opus 5.5 — Phase 2 (Task Implementation Brief). -->

# frontend · T130 · Phase 2 — Task Implementation Brief

## Task
**T130 — History amounts are strings** (`tasks.md:240`; R36, L7).

## Purpose
Pin that every amount in the history, not only a lone one, stays a decimal string.

## Scope
- **In:** `features/invoices/historyAmountsAreDecimalStrings.test.tsx`, and nothing else, under OQ-T130-1 (a).
- **Out:** production code; the scaler as its own subject (T131-T133); the invoice detail and the receipt.

## Files NOT to Modify
`spec/**`, `contracts/**`, `services/**`, `infra/deploy/secrets/**`, and every existing suite.

## Constraints
- **Cite, do not repeat**: single-amount values are T98's and T99's.
- Rows' owner must equal the token's `sub` (T128), or every case fails for that reason alone. REACHED lines must show the
  list was read.
- AC3 uses raw JSON where the wire shape matters (an unquoted number, `1e21`).
- AC4 reuses T129's way of catching the saved file. **If T129's review changes `ExportForm`, AC4 is re-checked.** The rest
  does not depend on it.
- `amount.ts` and the reader are mutated by the harness, not edited. Rows: the first row's decimals used for all; only the
  first or last row's amount checked; a bad row skipped instead of failing; a `Number` on rows past the first.
- Two capped worktrees; a light audit first.

## For Phase 3
- Is any of AC1-AC3 already failed by an existing case under those rows? A mutant only this suite kills is the evidence
  that the task adds something.

## Open Questions
OQ-T130-1 (owner); (a) is proposed.
