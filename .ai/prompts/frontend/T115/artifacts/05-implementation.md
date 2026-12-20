<!-- MODEL: Claude Opus 5.5 — Phase 5 (Implementation). -->

# frontend · T115 · Phase 5 — Implementation

| File | Change |
|---|---|
| `ReceiptScreen.tsx` | D1 and D2; details below |
| `InvoiceDetailScreen.tsx` | `readPayments` and `Payment` exported. D3: the link condition is `(state === 'ATTESTED' \|\| state === 'HELD') && receiptUuid !== null` |
| `i18n/catalogue.ts` | `receipt.paymentStatus` "Payment status: {{status}}"; `receipt.statusFailed` "The payment status could not be loaded." |

**`ReceiptScreen.tsx` in detail:**
- **D1:** once a receipt has loaded, and only then, it reads its own invoice's payments, once, through the strict
  `readPayments`, and takes the entry with the receipt's `paymentUuid`.
- **D2:** a match puts one line in the `StatusRegion`, "Payment status: …", worded by `statusKey`. Anything else reads
  `statusFailed`, and a 401 is the boundary's. The fifteen fields are untouched.

## Existing pins

| Pin | Change |
|---|---|
| T114 "reads the receipt once … starts no timer" | now the two reads in order, receipt then payments (D4). Its no-timer claims are kept. No other T114 case changed |
| **T108 AC3** "held after %s: … no link" | **narrowed, not loosened.** It asserted no link at all, which was true only while nothing linked a receipt. Now each entry's links must be **exactly** `[]`, or, for the one built body that carries a receipt (held after ATTESTED), exactly its own receipt. The title says so |
| The generated-client census | a second `ReceiptScreen` reader |
| The key pin | the two new keys |

T112's 12 cases are unchanged and green.
