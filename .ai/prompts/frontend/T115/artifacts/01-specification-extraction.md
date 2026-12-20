<!-- MODEL: Claude Opus 5.5 — Phase 1 (Specification Extraction). -->

# frontend · T115 · Phase 1 — Specification Extraction

## Business Rules
- **R34** (second sentence): if the payment is later placed in HELD after attestation, the receipt view shows the hold
  state alongside the receipt.
- **R32**: the state is shown truthfully.
- **R56**: a hold names no compliance reason. A post-attestation hold is a reorg, not compliance, but the view names
  no reason either way.
- **`tasks.md:216`**.

## Locked Decisions
- **L8**: the server's state is shown; nothing is inferred.
- **Payment-service L11**: the attested record is never rewritten, so the receipt stays, and so does every value.

## Files involved
**Production:**
- `ReceiptScreen.tsx`: the hold, read from the payment;
- `InvoiceDetailScreen.tsx`: the link on a held entry with a receipt;
- `catalogue.ts`.

**Test:** `receiptShowsHoldAfterAttestedReorg.test.tsx`.

## Acceptance Criteria (proposed)
1. **The receipt view shows the hold.** For a receipt whose payment is HELD:
   - all fifteen fields still show, unchanged;
   - a status line, "On hold" (`paymentState.held`), shows alongside them.

   An ATTESTED payment's receipt shows its status as "Attested".
2. **The payment's state is the server's** (OQ-T115-1). It is read from
   `GET /api/v1/invoices/{receipt.invoiceUuid}/payments` and matched on `paymentUuid`. If that read fails or the payment
   is missing, the receipt still shows, with a neutral "The payment status could not be loaded." It is never
   "Attested", and never silent.
3. **The invoice detail links a held payment's receipt** (OQ-T115-2): HELD with a `receiptUuid` links like ATTESTED.
   T112 still holds: no link before attestation, and a pre-attestation hold has no receipt to link.
4. **Nothing names a reason**, on the receipt or the entry.
5. The record.

## Open Questions
- **OQ-T115-1 (owner): how the receipt view learns the hold.**
  - **(a)** A second read, the payment list of the receipt's own invoice, with the status line taken from the matching
    payment.
  - **(b)** No second read: the hold shows only on the invoice detail, beside the link.

  (a) is proposed. R34 says "the receipt view SHALL show the hold state", and the receipt carries none.
- **OQ-T115-2 (owner): does a held payment with a receipt link it?**
  - **(a)** Yes, like ATTESTED.
  - **(b)** No.

  (a) is proposed. The receipt exists and stays valid as a record (L11), and the view now shows the hold beside it.

## Follow-up
- **FU-T115-1 (backend):** payment-service never performs ATTESTED→HELD, though L11 says MUST (00 §2).
