<!-- MODEL: Claude Opus 5.5 — Phase 5 (Implementation). -->

# frontend · T119 · Phase 5 — Implementation

| File | Change |
|---|---|
| `InvoiceDetailScreen.tsx` | D1 and D2; details below |
| `i18n/catalogue.ts` | `invoice.confirmationsLabel: 'Confirmations'` |

**`InvoiceDetailScreen.tsx` in detail:**
- **D1:** `Payment` gains `confirmations`. `readPayments` requires an integer ≥ 0, or fails the whole read.
- **D2:** `COUNTING = ['WATCHING', 'SEEN', 'CONFIRMING']`. The entry shows "Confirmations" with `String(confirmations)`
  after the status, only for those states.
- **D3:** the T110 diff is untouched (it compares `state`).

## Existing pins, MEASURED by the whole-suite run (Phase 4, 2.4)

| Pin | Change |
|---|---|
| **T105 `statusOf`** | it pinned an entry's labels as exactly `[Status]`. It now takes the payment and pins **exactly** `[Status]`, or `[Status, Confirmations]` for a counting state, *and* checks that count's value against the body. Its four callers pass the payment |
| **T106 AC1** (CONFIRMING→SEEN, SEEN→WATCHING) | exactly `[Status, Confirmations, Moved back]`, the count's value checked |
| **T106 AC2** (never reorged, a SEEN body) | exactly `[Status, Confirmations]` |
| **The `NOT_SESSION_STATE` census** | gains `InvoiceDetailScreen.tsx`'s `COUNTING` (1 declaration, with a reason) |
| **The key pin** | gains the key |

**None was loosened.** Every pin stays an exact list, and two now also check a value. T112's and T114's suites passed
unchanged.
