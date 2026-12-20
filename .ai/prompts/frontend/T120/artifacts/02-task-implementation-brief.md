<!-- MODEL: Claude Opus 5.5 — Phase 2 (Task Implementation Brief). -->

# frontend · T120 · Phase 2 — Task Implementation Brief

## Task
**T120 — Confirmation count**, as restated: the count with no "required" number (`tasks.md:224`, `:182`; R39).

## Purpose
A merchant is never shown a confirmation threshold that the platform does not decide by. Finality is the chain's
marker, already shown as the status.

## Scope
- **In:** the named suite, test only.
- **Out:**
  - any threshold, progress bar or "x of y";
  - FU-T119-1, the backend fix.

## Inputs
- The VERBATIM live bodies from T119.
- A built Tron body (`chain: 'TRON'`), labelled as built, because Tron's policy is the one that tempts a "of 19".

## Files to Create
`features/invoices/confirmationCountShownAgainstRequired.test.tsx`.

## Files NOT to Modify
- production code;
- `spec/**`, `contracts/**` and `services/**`;
- `infra/deploy/secrets/**`.

## Acceptance Criteria
AC1-AC5 as in 01.

## Constraints
- **REACHED:** each absence case first asserts the count it is checking.
- **Comments are stripped** in any scan that asserts what the catalogue says.
- The contract case reads `contracts/api/payments.yaml` and finds `confirmations` first, so it cannot pass over an
  empty property set.

## Open Questions
None.
