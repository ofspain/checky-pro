<!-- MODEL: Claude Opus 5.5 — Phase 1 (Specification Extraction). -->

# frontend · T121 · Phase 1 — Specification Extraction

## Business Rules
- **R55**: where a payment carries an address-poisoning flag, the payment view shows a warning (payment-service R16).
- **Crypto-service R17**: the flag means the payer address closely resembles a previously seen counterparty for the
  same watch, but differs.

## Locked Decisions
- **L8**: the server's values; nothing inferred. The SPA never compares addresses itself.

## Files involved
**Production:** `InvoiceDetailScreen.tsx` and `catalogue.ts`.

**Test:** `addressPoisoningFlagShowsWarningOnPaymentAndReceipt.test.tsx`, the payment half; T122 owns the receipt.

## Acceptance Criteria (proposed)
1. **The reader:** `addressPoisoningFlag` is required and a boolean; anything else fails the whole read.
2. **A flagged payment shows the warning**, in every state that can carry the flag: FINALIZED, ATTESTED and HELD (all
   built).
3. **An unflagged payment shows none**, in every state (live bodies). REACHED: the status is asserted first.
4. **The warning names no address**, and says nothing the server did not: neither which address it resembles nor that
   the payment is fraudulent.
5. **Two payments: only the flagged one warns.**
6. The record.

## Open Questions
- **OQ-T121-1 (owner): the warning's form and words.**
  - **(a)** A `Text` line at the **top** of the payment's entry, before its status, so it is read first:
    "Warning: the sender's address closely resembles an address seen before for this invoice. Check it before relying
    on this payment."
  - **(b)** A "Warning" field in the entry's field list, with the same words.
  - **(c)** A new warning primitive (for example `role="note"` and a distinct tone). This would be the 27th primitive,
    and its cost must be justified.

  **(a) is proposed.** It uses an existing primitive and is read before the status. It isn't a live region: the warning
  arrives with the payment, and T110 already announces status changes. The words follow the contract's description and
  crypto R17, and claim nothing more.

## Follow-ups
**FU-T121-1 (backend):** the flag is never raised (00 §2).
