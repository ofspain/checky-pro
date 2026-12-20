<!-- MODEL: Claude Opus 5.5 — Phase 13 (PR Preparation). -->

# frontend · T114 · Phase 13 — PR Preparation

| | |
|---|---|
| **Consumes** | `12-specification-verification.md` — **PASS** |
| **Status** | **CLOSED — PASS** |

## Commit title

```
frontend(T114): an attested payment's signed receipt, every signed field, at /app/receipts/:id (R34)
```

## Commit message

```
The receipt route (the receipt.issued email's target) now shows the
signed receipt: all fifteen fields in the signed order, the amount also
scaled. An attested payment's entry links to it. An unknown receipt and
another merchant's read the same "No receipt was found."; a malformed
id sends nothing; any partial or mistyped body fails the whole read.
MERCHANT only.
```

## Files

| Production | Tests |
|---|---|
| `features/invoices/ReceiptRoute.tsx` and `ReceiptScreen.tsx` (new); `app/routes.tsx` (`RECEIPT_PATH`, the element); `InvoiceDetailScreen.tsx` (the link); `i18n/catalogue.ts` | `receiptShowsVerifiableFieldsAtAttested.test.tsx` (new, 35); ten census pins grown (05) |

## Verification

| Check | Result |
|---|---|
| `tsc` | 0 |
| `oxlint` | 0 |
| Whole suite | **3717/3717** |
| Harness | 34/34 killed, 1 equivalent retired |
| Per-case | **35/35** |
