<!-- MODEL: Claude Opus 5.5 — Phase 6 (Test Implementation). -->

# frontend · T115 · Phase 6 — Test Implementation

`features/invoices/receiptShowsHoldAfterAttestedReorg.test.tsx` has **17 cases**.
- The receipt and the attested payment are the live T114 captures.
- The held payment is BUILT from the live one (FU-T115-1), labelled.

| AC | Cases | What |
|---|---|---|
| AC1 (D1, D2) | 4 | <ul><li>a held receipt: the region reads exactly "Payment status: On hold", and all sixteen labels and the signed values are unchanged;</li><li>an attested one reads "Payment status: Attested";</li><li>the status is the receipt's own payment's, not another's on the invoice;</li><li>the two reads, in order, once each</li></ul> |
| AC2 (D2) | 8 | <ul><li>a 500, a 404, a network failure, an unreadable list, or a list without this payment: each reads "The payment status could not be loaded.", with no "Attested" and the receipt unchanged;</li><li>a receipt that is not found, unreadable, or malformed reads no payments at all</li></ul> |
| AC3 (D3) | 3 | <ul><li>the held entry with a receipt reads "On hold" and has exactly one receipt link;</li><li>following it opens the receipt with the hold beside it;</li><li>a hold before attestation links none</li></ul> |
| AC4 | 1 | T111's reason words plus "reorg" and "revoked", found in no text or attribute of the held receipt's view |
| AC5 | 1 | the record |

**Verified:**

| Check | Result |
|---|---|
| Named suite | 17/17 |
| `tsc` | 0 |
| `oxlint` | 0 |
| Whole suite | **3734/3734** over 99 files (3717 + 17) |
