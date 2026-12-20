<!-- MODEL: Claude Opus 5.5 — Phase 4 (Human Approval: frozen brief). -->

# frontend · T114 · Phase 4 — Human Approval (frozen)

| | |
|---|---|
| **Consumes** | `03-design-challenge.md` (Kimi 2.7): don't freeze until OQ-T114-1/2 are resolved and 2.4, 2.5 and 2.7 are clarified |
| **Owner items** | **OQ-T114-1 and OQ-T114-2, frozen as (a)** (the owner replied "kimi done" only; open to override) |

| § | Finding | Verdict |
|---|---|---|
| 2.1 | lock (a), with a field table | **(a) accepted. Kimi's table is wrong.** It recites `previousReceiptHash`, `blockHash` and `attestedAt`/`createdAt`, none of which exist. It drops `merchantAccountUuid`, `finalizedAt` and `signedAt`. The 15 fields are the contract's `required` list (`payments.yaml:310-312`), and the live body has exactly those, in that order (00 §3). D1 is derived from them |
| 2.2 | lock (a); the link only at ATTESTED | **Accepted** (D2), with the router's `TextLink` as the invoice list uses it (no hand-built basename) |
| 2.3 | reuse the id check | **Accepted** (D3) |
| 2.4 | a 403 reads "not found" | **Rejected.** The contract never sends 403 for another merchant's receipt (`payments.yaml:106-108`); that is a 404 (measured). A 403 would mean a missing MERCHANT role, which the route gate already prevents. It reads the neutral failure, which discloses nothing either. 401 is the boundary's (D3) |
| 2.5 | a strict reader | **Accepted** (D4) |
| 2.6 | `scaleBaseUnits` | **Accepted** (D1) |
| 2.7 | the MERCHANT gate | **Accepted**: `useCanSeeInvoices`, and anyone else goes home, exactly as `InvoiceDetailRoute` does. **OQ-T114-4 is answered by that file**: it redirects |
| 2.8 | read once, no polling | **Accepted** (D5) |
| 2.9 | wire the existing path | **Accepted** |
| 2.10 | T112 unchanged | **Accepted** (D2) |
| OQ-T114-3 | path and shape | **Answered by measurement** (00 §3) |

## Decisions (frozen)

| # | Decision |
|---|---|
| D1 | **The fields:** `ReceiptScreen` at `receipts/:id` shows all 15 in the signed order, each labelled: receiptUuid, invoiceUuid, paymentUuid, merchantAccountUuid, chain, txHash, tokenContractAddress, tokenDecimals, **amount** (two rows: scaled by `scaleBaseUnits`, and the signed base-unit string), payToAddress, fromAddress, **finalizedAt**, signature, kmsKeyId, **signedAt**. The two timestamps go through `Timestamp`, whose `dateTime` keeps the signed string exactly. Everything else is verbatim |
| D2 | **The link:** an entry links "View receipt" to `/receipts/{receiptUuid}` **only when `state === 'ATTESTED'` and the uuid is non-null**. Whether a HELD entry with a receipt links is T115's |
| D3 | **Status to screen:** <ul><li>a malformed id → "No receipt was found.", with no request (`isInvoiceId`, the shared uuid check);</li><li>404 → the same line;</li><li>401 → nothing (the boundary);</li><li>anything else, a network error, or an unreadable 200 → "The receipt could not be loaded."</li></ul> |
| D4 | **The reader:** every field is required and typed: strings, `tokenDecimals` an integer from 0 to 255, `amount` digits only. Any failure fails the whole read, and nothing partial is shown |
| D5 | **One read** on arrival. No timer and no visibility listener |
| D6 | `ReceiptRoute`: MERCHANT only (`useCanSeeInvoices`); anyone else is sent home |
