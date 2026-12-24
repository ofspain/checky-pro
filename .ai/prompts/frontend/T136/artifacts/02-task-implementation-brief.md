<!-- MODEL: Claude Opus 5.5 — Phase 2 (Task Implementation Brief). -->

# frontend · T136 · Phase 2 — Task Implementation Brief

## Scope
- **In:** `e2e/identityErrorsIndistinguishableAcrossAccountStates.e2e.ts` in `pnpm e2e`, and the record. Under OQ-T136-1 (a),
  also a **backend** change to `TotpAuthenticationProvider`.
- **Out:** the SPA; T29's suite unchanged unless a case is found wrong.

## Open questions for the owner

- **OQ-T136-1, the login timing leak (00 §2).**
  - **(a) Fix the backend first (proposed).** Every refusal costs one password hash: a dummy hash for an unknown email, and
    the password checked before usability for a disabled or locked account. Backend tests show `matches` runs exactly once
    in every state. T136's live check then asserts the six refusal times agree within a tolerance.
  - (b) T136 stays in the SPA's scope (`agents.md:44`); the leak is carried as a backend follow-up, and the live check asserts
    copy, redirect and page only.
- **OQ-T136-2, registration timing.** 170 ms in four samples is not settled. **(a)** Measure it properly in Phase 6 and fold
  it into OQ-T136-1 if it holds (proposed); (b) leave it.

## For Phase 3
Is the tolerance for AC3 sound with a ~500 ms hash and 4-8 samples? Should the live check also cover registration?
