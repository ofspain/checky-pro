<!-- MODEL: Claude Opus 5.5 — Phase 6 (Test Implementation). -->

# frontend · T116 · Phase 6 — Test Implementation

`features/invoices/receiptNeverCachedClientSide.test.tsx` has **8 cases**. Its fixtures are T115's: the live receipt,
payment and invoice, and the built held payment.

| AC | Cases | What |
|---|---|---|
| AC1 (D1) | 3 | the receipt read and the status read are each NetworkOnly and not cacheable; T11's receipt row is still there |
| AC2 (D2) | 3 | the attested receipt, the held receipt, and invoice → link → receipt. Each: REACHED (the signature on screen, the stubs in place), then no `setItem`, no `caches.open`, no `indexedDB.open`, and neither storage holding the signature, the receipt uuid or the tx hash |
| AC3 (D3) | 1 | the invoices folder's production files, comments stripped: no storage API. `ReceiptScreen.tsx`'s real code was read, and the pattern catches a synthetic violation |
| AC4 | 1 | the record |

**Verified:**

| Check | Result |
|---|---|
| Named suite | 8/8 |
| `tsc` | 0 |
| `oxlint` | 0 |
| Whole suite | **3742/3742** over 100 files (3734 + 8) |
