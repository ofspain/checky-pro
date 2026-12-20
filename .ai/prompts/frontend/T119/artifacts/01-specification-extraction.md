<!-- MODEL: Claude Opus 5.5 — Phase 1 (Specification Extraction). -->

# frontend · T119 · Phase 1 — Specification Extraction

## Business Rules
- **R39** as restated (`tasks.md:181`): show the current state and `confirmations` truthfully. There is no
  unknown-token outcome in the MVP.
- **R32**: the state is shown truthfully. That is already met (T105-T111).
- **`tasks.md:220`**.

## Locked Decisions
- **L8**: the server's values; nothing inferred.
- **Crypto-service L4**: finality is the chain's finalized marker, not a count.

## Files involved
**Production:** `InvoiceDetailScreen.tsx` (the reader and the entry) and `catalogue.ts`.

**Test:** `unknownTokenAndConfirmationCountShownTruthfully.test.tsx`.

## Acceptance Criteria (proposed)
1. **The reader:** `confirmations` is required, a non-negative integer, and anything else fails the whole read (T105's
   rule).
2. **The entry:** a payment that is SEEN or CONFIRMING shows "Confirmations" with the server's count, exactly. WATCHING
   after a reorg shows it too, because the count it kept is still the server's word (OQ-T119-1).
3. **From FINALIZED on** (FINALIZED, ATTESTED, HELD), no count is shown. Finality is the chain's marker, and the count
   the server reports there is a reset 0 (FU-T119-1), not a measurement (OQ-T119-1).
4. **No unknown-token condition is shown or invented.** No "unknown token" copy exists in the catalogue or on screen.
5. The record.

## Open Questions
- **OQ-T119-1 (owner): which states show the count.**
  - **(a)** Only before finality (WATCHING, SEEN, CONFIRMING), so a finalized payment never reads "0 confirmations".
  - **(b)** Every state, verbatim, including the 0.

  (a) is proposed. Truthful means true to the chain: after finality the count is a server reset (FU-T119-1), and the
  finalized marker, already shown as the status, is what decides. A CREATED payment has no on-chain transfer, so it is
  never listed with a count.

## Follow-ups
- **FU-T119-1 (backend):** `confirmations` is reset to 0 at FINALIZED (00 §3).
