<!-- MODEL: Claude Opus 5.5 — Phase 1 (Specification Extraction). -->

# frontend · T120 · Phase 1 — Specification Extraction

## Business Rules
- **R39** as restated (`tasks.md:182`): the count is shown without a "required" number.
- **Crypto-service R6, R7, `agents.md:90`**: finality is the chain's marker, set by a per-chain policy.

## Locked Decisions
- **L8**: the server's values; nothing inferred.
- **T119 D2**: the count is shown before finality only.

## Files involved
Test only: `features/invoices/confirmationCountShownAgainstRequired.test.tsx`. No production change.

## Acceptance Criteria (proposed)
1. **The field is the count alone.** For each counting state, on Ethereum and on a built Tron payment, the
   Confirmations value is exactly the count's digits: no "of", no "/", no second number.
2. **The entry names no threshold.** Its text has no "required", "target", "remaining", "needed" or "of N" near the
   count, and no number but the count and the dates.
3. **The catalogue holds no such copy.** No string names a required, target or remaining confirmation count.
4. **The contract offers none.** `PaymentResponse`'s properties include `confirmations` and nothing naming a
   required or target count. If the contract ever adds one, this case fails, and the task must be revisited.
5. The record.

## Open Questions
**None.** The title's "against the required count" is replaced by the spec's own restatement (§1), not by a choice of
mine.
