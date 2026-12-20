<!-- MODEL: Claude Opus 5.5 — Phase 1 (Specification Extraction). -->

# frontend · T112 · Phase 1 — Specification Extraction

## Business Rules
- **R33** (`requirements.md:128`): if a payment has not reached ATTESTED, no receipt is displayed. At FINALIZED, the
  status is "finalized, receipt pending" (T105; T113 pins it).
- **`tasks.md:212`.**

## Locked Decisions
- **L8.**
- **`agents.md:75`**: a receipt appears only from ATTESTED.

## Files involved
**Test only:** `features/invoices/receiptNotShownBeforeAttested.test.tsx` (`package.md`).

## Acceptance Criteria
1. For each of CREATED, WATCHING, SEEN, CONFIRMING and FINALIZED, the detail screen sends **no `/api/v1/receipts/`
   request**. It shows no receipt: no link to `receipts/…`, and no receipt UUID in the text or in any attribute.
2. The same holds **even when such a body carries a `receiptUuid`**. That breaks the contract, but the rule is the
   state's.
3. The same holds across a T110 refresh.

## Open Questions
None for the owner. The pre-attestation HELD case is T111's, whose words state "no receipt issued".
