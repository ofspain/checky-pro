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

## Owner decision, 2026-12-24

**OQ-T136-1 → (a) "Fix backend first".** Done ahead of Phase 3 (commit 76c4a913). `TotpAuthenticationProvider` now spends one
hash on every refusal: a dummy hash for an unknown email, and the password checked before the account state. Three unit
cases that asserted the encoder was never touched on those paths now assert exactly one hash. Auth suite 803/803.

**Re-measured live after the rebuild**, four interleaved rounds, medians:

| State | Before | After |
|---|---|---|
| active, wrong password | 507 ms | 504 ms |
| unknown email | 9 ms | 496 ms |
| pending | 6 ms | 495 ms |
| suspended | 7 ms | 498 ms |
| locked | 8 ms | 500 ms |
| deleted | 7 ms | 490 ms |

`pnpm e2e` 10/10 after, so a right password still signs in for USER, MERCHANT and ADMIN.
