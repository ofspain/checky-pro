<!-- MODEL: Claude Opus 5.5 — Phase 2 (Task Implementation Brief). -->

# frontend · T132 · Phase 2 — Task Implementation Brief

## Task
**T132 — Scaling uses no Number** (`tasks.md:242`; R37, L7).

## Purpose
Catch a numeric conversion anywhere on the scaling path, by what it does and not by what its variable is called.

## Scope
- **In:** `features/invoices/amountScalingUsesNoNumberType.test.ts(x)`, and nothing else, under OQ-T132-1 (a).
- **Out:** production code, existing suites, the export file (the server's bytes), values shown (T131).

## Files NOT to Modify
`spec/**`, `contracts/**`, `services/**`, `infra/deploy/secrets/**`, and every existing suite.

## Constraints
- A watch cannot see a unary `+` or `* 1`; only a source check can. Hence both kinds.
- Each check needs a sentinel proving it finds what it looks for.
- The watch needs amounts long enough that their digits are not in a date, an id or a count by chance.
- Harness rows must include 00 §4's five. All five survive today.
- Two capped worktrees; a light audit first.

## For Phase 3
- AC1 lists nine operations across five files, so a new counter in a screen must be added to it. Is that upkeep justified in
  the callers, or does AC2's watch suffice there? A unary `+` in a caller would then go unseen.
- Is Vite's `parseSync` acceptable in a test? The compiler's own API is not usable (00 §5).
- What numeric route does AC1 still miss? One is known: a helper in a file outside the five.

## Open Questions
OQ-T132-1 (owner); (a) is proposed.
