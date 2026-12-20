<!-- MODEL: Claude Opus 5.5 — Phase 1 (Specification Extraction). -->

# frontend · T114 · Phase 1 — Specification Extraction

## Business Rules
- **R34**: when a payment reaches ATTESTED, the SPA shows the signed receipt and its verifiable fields. (The hold
  after attestation is T115.)
- **R37**: every amount is shown as a decimal string, scaled without `Number`.
- **R33** (T112): nothing before ATTESTED.
- **`tasks.md:215`**.

## Locked Decisions
- **L8**: the server's state is the truth, and the SPA never infers.
- **L14**: the route set; `receipts/:id` is already declared.
- **`agents.md:75`**: a verifiable receipt appears only from ATTESTED.

## Files involved
**Production:**
- `features/invoices/ReceiptRoute.tsx` and `ReceiptScreen.tsx`, both new;
- `routes.tsx`, which attaches the element;
- the ATTESTED entry's link in `InvoiceDetailScreen.tsx`;
- `catalogue.ts`.

**Test:** `receiptShowsVerifiableFieldsAtAttested.test.tsx`.

## Acceptance Criteria (proposed)
1. `/app/receipts/{uuid}` reads `GET /api/v1/receipts/{uuid}` once. For the live body, it shows every contract field in
   the signed order, labelled (OQ-T114-1):
   - the amount scaled by `tokenDecimals`;
   - the base-unit amount, signature, `kmsKeyId`, hashes, addresses and uuids verbatim;
   - the timestamps through `Timestamp`.
2. An ATTESTED payment's entry links to `receipts/{receiptUuid}` (OQ-T114-2). T112 still holds: no link before ATTESTED.
3. A 404 reads "Receipt not found", the same for an unknown receipt and another merchant's, and never "forbidden". A
   malformed id reads the same and sends no request. Any other failure reads a neutral failure.
4. The reader is strict: a missing or mistyped required field fails the whole read, and no partial receipt is ever
   shown.
5. A role other than MERCHANT is sent home, as on the invoice detail.
6. The record.

## Open Questions
- **OQ-T114-1 (owner): which fields, and how.**
  - **(a)** All 15, in the contract's signed order. The amount is shown both scaled and in base units (the signed
    value).
  - **(b)** A merchant-facing subset, with signature and key hidden behind a toggle.

  (a) is proposed: "verifiable" needs the signed values exactly.
- **OQ-T114-2 (owner): how a merchant reaches it.**
  - **(a)** A "View receipt" link on the ATTESTED payment's entry, plus the email link to the route.
  - **(b)** The receipt inline on the invoice detail.

  (a) is proposed: it reuses the declared route and the email target, and it keeps the invoice detail's T110 refresh
  away from receipt reads.
