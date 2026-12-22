<!-- MODEL: Claude Opus 5.5 — Phase 2 (Task Implementation Brief). -->

# frontend · T133 · Phase 2 — Task Implementation Brief

## Task
**T133 — Zero-decimal token** (`tasks.md:243`; R37).

## Purpose
Close 00 §3's hole, and pin that a zero-decimal amount is whole wherever it is shown or typed.

## Scope
- **In:** `features/invoices/zeroDecimalTokenShowsWholeAmount.test.tsx`, and nothing else, under OQ-T133-1 (a).
- **Out:** production code; values at other decimals (T131); conversions (T132).

## Files NOT to Modify
`spec/**`, `contracts/**`, `services/**`, `infra/deploy/secrets/**`, and every existing suite.

## Constraints
- AC2 goes through the form, and also calls `toBaseUnits` directly: the hole is in the function, and the form shows it.
- A refusal is asserted with a REACHED line: the form rendered, and the amount field is marked.
- Harness rows must include 00 §3's surviving mutant, written without a `-`.
- Harness one run at a time, or two worktrees with nothing else running; a light audit first.

## For Phase 3
- AC1: is citing 00 §2's cases enough, or should T133 repeat one per screen so its own name stands for the rule?
- Should `.5` (no whole digit) be in AC2? T104 refuses it already.

## Open Questions
OQ-T133-1 (owner); (a) is proposed.
