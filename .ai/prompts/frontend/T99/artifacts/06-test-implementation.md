<!-- MODEL: Claude Opus 5.5 — Phase 6 (Test Implementation). -->

# frontend · T99 · Phase 6 — Test Implementation

`features/invoices/invoiceAmountRenderedAsDecimalStringOnly.test.tsx`: **26 cases**.

| AC | Cases | What |
|---|---|---|
| AC1 | 14 | twelve amounts through the screen from a raw JSON body: 2^53 - 1 to 2^53 + 2 at 0 and 6 decimals, 30 digits at 18, `2^256 - 1` (78 digits, the uint256 maximum) at 18 and 0, `300000`/6 → `0.3`; `0.1` and `0.2` exact; whitespace inside the JSON |
| AC2 | 4 | a sentinel proving the spies record a converted slice, keep `Number`'s statics working, and stop when restored; three renders with no `Number`, `parseInt` or `parseFloat` call holding the amount's digits, each first proving the amount rendered |
| AC3 | 3 | a sentinel per rule (flagged in code, silent in comments and strings; legal shapes pass; `${…}` is still code); the reach over all of `src` equals the list (the screen, the scaler, the catalogue key); no scanned module breaks a rule |
| AC4 | 4 | unquoted `1500000`, `9007199254740993`, `1e21` and 30 digits: the read fails and no three-digit run of the number, as sent or as parsed, is on the screen |
| AC5 | 1 | `tasks.md` |

Named **26 / 26**; whole **3360 / 3360**.
