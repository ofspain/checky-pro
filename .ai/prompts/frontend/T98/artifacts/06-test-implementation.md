<!-- MODEL: Claude Opus 5.5 — Phase 6 (Test Implementation). -->

# frontend · T98 · Phase 6 — Test Implementation

`features/invoices/invoiceListShowsStatesAndDecimalStringAmounts.test.tsx`: **63 cases**. Every request reaches
`mockFetch` and is counted.

| AC | Cases | What |
|---|---|---|
| AC1 | 8 | MERCHANT: one GET, no query, same origin, the tab's bearer, the heading focused; the banner link and its order with Admin; six non-MERCHANT role sets (`[]`, USER, ADMIN, COMPLIANCE, lower-case, a non-array claim) sent home with nothing read |
| AC2 | 3 | the six fields in order and the server's order; hidden fields absent; reference null/empty/blank → None, padding kept; token and chain as sent; markup as text |
| AC3 | 2 | the six state words; no key or value says "pending" |
| AC4 | 17 | fifteen amounts through the screen (including 2^53 + 1, 30 digits at 18 decimals, 255 decimals, leading zeros, zero); the raw base unit absent; a source scan of the scaler (no `Number`, `parseInt`, `parseFloat`, `BigInt`, `Math`; arithmetic only on counts) |
| AC5 | 30 | loading then list; empty; 26 failures (403, 500, transport, a 202, and 22 body shapes, including one bad item among good ones); the bounds and an absent reference read; 401 is the boundary's |
| AC6 | 3 | no key leaks in four states; the screen calls `createPaymentsApi` with a literal path and nothing else; `tasks.md` |

Plus two in `generatedClientCompiles` (the payments client byte for byte; `/api/v1` in `payments.ts` alone).

Named **63 / 63**; whole **3334 / 3334**.
