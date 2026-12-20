<!-- MODEL: Claude Opus 5.5 — Phase 6 (Test Implementation). -->

# frontend · T114 · Phase 6 — Test Implementation

`features/invoices/receiptShowsVerifiableFieldsAtAttested.test.tsx` has **35 cases**. Its fixtures are the live
receipt, payment and invoice (00 §3), all verbatim.

| AC | Cases | What |
|---|---|---|
| AC1 (D1, D5) | 3 | <ul><li>the sixteen labels in order; the fifteen values equal the body's own key order (the signed order), verbatim; the amount scaled to "1";</li><li>both timestamps' `dateTime` is the signed string;</li><li>exactly one request, `GET /api/v1/receipts/{uuid}`; no `setInterval`, and no timeout of a second or more</li></ul> |
| AC2 (D2) | 2 | <ul><li>the live ATTESTED entry holds exactly one receipt link, "View receipt" → `/app/receipts/{uuid}`, and the detail reads no receipt;</li><li>following it (focus, then click) opens the receipt</li></ul> |
| AC3 (D3) | 7 | <ul><li>an unknown receipt's live 404 reads not found;</li><li>another merchant's reads the same, the same text throughout;</li><li>a malformed id reads not found and sends nothing;</li><li>a 500, a 403, a network failure, and a 200 that is not a receipt each read failed, with no fields</li></ul> |
| AC4 (D4) | 21 | each of the 15 fields removed; six mistypes (decimals as a string, not whole, above 255; amount with a point, or as a number; signature null). Each reads failed with no fields |
| AC5 (D6) | 1 | a USER session is sent home and reads nothing |
| AC6 | 1 | the record |

**Verified:**

| Check | Result |
|---|---|
| Named suite | 35/35 |
| `tsc` | 0 |
| `oxlint` | 0 |
| Whole suite | **3717/3717** over 98 files (3682 + 35) |
