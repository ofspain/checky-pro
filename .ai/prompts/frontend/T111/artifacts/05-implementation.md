<!-- MODEL: Claude Opus 5.5 — Phase 5 (Implementation). -->

# frontend · T111 · Phase 5 — Implementation

| File | Change |
|---|---|
| `features/invoices/paymentState.ts` | `statusKey(state, receiptUuid)` (D3). Its return type is the typed key union, not `string`, because the catalogue-typed `t()` rejects a bare string; the first `tsc` run measured it |
| `features/invoices/InvoiceDetailScreen.tsx` | the reader reads `receiptUuid`: absent → null, a non-string fails (D2). `PaymentEntry` and T110's announcement both use `statusKey` (D3) |
| `i18n/catalogue.ts` | `paymentState.heldNoReceipt` = "On hold, no receipt issued" (D1) |
| `app/screensRenderThroughDesignSystemPrimitivesOnly.test.tsx` | key pin |
| **Older suites (D5), measured: exactly these failed and nothing else** | <ul><li>T105: the HELD case (that body has no receipt) now expects `heldNoReceipt`, and the frozen-copy object gains `heldNoReceipt`;</li><li>T108: AC1-AC2's table gains each body's expected words, `heldNoReceipt` for the four without a receipt and `held` for the ATTESTED one with one;</li><li>T110: the hold case expects `heldNoReceipt`</li></ul> T108 AC3's and T109's "On hold" substring checks hold unchanged |

**Also measured:** the lint end-to-end case (`lintRejectsHandWrittenBackendFetch`) failed only while `tsc` did, and
passes now.

**Verified:**
- `tsc` 0;
- `oxlint` 0;
- whole suite **3654/3654**.

**Deviations:** none.
