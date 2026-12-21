<!-- MODEL: Claude Opus 5.5 — Phase 2 (Task Implementation Brief). -->

# frontend · T131 · Phase 2 — Task Implementation Brief

## Task
**T131 — Base-unit scaling** (`tasks.md:241`; R37, L7).

## Purpose
Close the two measured holes (00 §3), and pin that every displayed amount is scaled by its own token's decimals.

## Scope
- **In:** `features/invoices/baseUnitAmountsScaledByTokenDecimalsWithoutNumber.test.tsx`, and nothing else, under
  OQ-T131-1 (a).
- **Out:** production code; the conversion scan (T132); zero-decimal wording (T133); the export file.

## Files NOT to Modify
`spec/**`, `contracts/**`, `services/**`, `infra/deploy/secrets/**`, and every existing suite.

## Constraints
- Expected values are literals, never the scaler's own output.
- The list's rows and T128's owner check: the token's `sub` must be the rows' owner.
- The detail reads the invoice and its payments; the receipt reads the receipt, and its payment for the status. Reuse the
  bodies the T100, T101 and T114 suites captured, changing only the amount and decimals.
- Harness rows must include 00 §3's four mutants. The two that survive today are the evidence the task adds something.
- Two capped worktrees; a light audit first.

## For Phase 3
- Is AC4's scan worth its upkeep, given T99's module list already forces a new amount module to be declared?
- Should AC1 cover 255, which no real token uses but the contract allows?

## Open Questions
OQ-T131-1 (owner); (a) is proposed.
