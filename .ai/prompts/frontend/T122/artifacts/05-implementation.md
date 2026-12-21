<!-- MODEL: Claude Opus 5.5 — Phase 5 (Implementation). -->

# frontend · T122 · Phase 5 — Implementation

| File | Change |
|---|---|
| `ReceiptScreen.tsx` | **D1:** `StatusRead`'s `known` kind carries `flagged`, taken from the receipt's own payment. **D2:** when it is true, the T121 warning (`invoice.addressPoisoningWarning`) follows the status line inside the `StatusRegion`. **D3:** the failed kind is unchanged |

- No catalogue change: the T121 key is reused.
- No new request.

**Existing pins, MEASURED (Phase 4, 2.9):** the whole-suite run after the change was **3789/3789, with no failure**.
The T114 and T115 receipt fixtures carry the live, unflagged payment. **No pin was touched.**
