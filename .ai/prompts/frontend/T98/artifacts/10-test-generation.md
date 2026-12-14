<!-- MODEL: Claude Opus 5.5 — Phase 10 (Test Generation). -->

# frontend · T98 · Phase 10 — Test Generation

## 1 · Vacuity hunted

| Suspicion | Verdict |
|---|---|
| "Sent home, nothing read" passes because nothing ever reads | the MERCHANT case asserts exactly one read; row 2 (everyone offered) killed |
| The bearer assertion passes because every request carries one | row 9 (no boundary) killed it: without the middleware the header is absent |
| The amount table passes on one shape only | fifteen rows, including 2^53 + 1, 255 decimals, all zeros and leading zeros; rows 41-45 and 47 each killed |
| "Raw base unit absent" passes on an amount that happens to scale to itself | `2500000`/6, which reads `2.5`; row 39 killed |
| The scaler scan passes over an empty file | it asserts `export function scaleBaseUnits(` first, and pins the three count operations exactly |
| "Every field in order" passes on one invoice | three invoices, out of `createdAt` order, and the server's order is asserted |
| The failure table passes because the screen never leaves loading | each case asserts the region's exact text is the failed line; row 36 (no failed line) killed |
| The "pending" case passes on an empty key set | it asserts 18 `invoices.*` keys first; row 46 killed |
| A narrowed older case no longer measures anything | T73's role case still asserts `false` for `[]` and `['USER']` on both reads, and that MERCHANT is named exactly once |

**No suite change.**

## 2 · Totals

| | |
|---|---|
| Rows | 48: 1 canary, 46 killable, 2 equivalent (10, 11) |
| Result | **46 / 46 killed own**; canary live; 0 broken; 0 disagreements |
| Per-case | **61 / 63** |
| Named / whole | **63 / 63**; **3334 / 3334** |
