<!-- MODEL: Claude Opus 5.5 — Phase 4 (Human Approval: frozen brief). -->

# frontend · T99 · Phase 4 — Human Approval (frozen)

| | |
|---|---|
| **Consumes** | `03-design-challenge.md` (Kimi 2.7): "do not freeze until 2.1 is resolved and 2.2-2.4 clarified" |
| **Owner items** | none |

## 1 · Kimi's findings, checked

| § | Finding | Verdict |
|---|---|---|
| 2.1 | Forbidding `BigInt` contradicts `agents.md:70-72` ("string or bigint shifting") | **Accepted, and it was a real error in my AC2.** `BigInt` of a digit string is exact; the loss the rule exists to stop is `Number`'s. `BigInt` is dropped from the scan and the spies (D3) |
| 2.2 | "Names an amount" is ambiguous | **Accepted** (D4): an identifier containing `amount`, any case, after comments and string literals are stripped |
| 2.3 | Spies miss a converted slice | **Accepted** (D2): a spy records any argument whose text is a run of three or more of the amount's digits. The source scan is the primary defence; the spies are the runtime check |
| 2.4 | Strip string literals too | **Accepted** (D3) |
| 2.5 | Which neighbours of 2^53 | **Accepted** (D1): 2^53 - 1, 2^53, 2^53 + 1, 2^53 + 2 |
| 2.6 | Why 78 digits | **Accepted with the reason:** 78 digits is `2^256 - 1`, the largest ERC-20 balance a uint256 can hold (measured: `(2n**256n-1n).toString().length` is 78) |
| 2.7 | No digit of a rejected JSON number shown | **Already AC4**; made exact in D5 |
| 2.8 | T99 leans on T98's reader | **Accepted as a note**: AC4 asserts the outcome on the screen, so a relaxed reader fails T99 too, which is the point |
| 2.9 | `Intl.NumberFormat` and future grouping | **Accepted as stated:** forbidden today; a grouping task must amend the scan deliberately. Measured: `Intl.NumberFormat('en').format('12345678901234567890.5')` keeps every digit, so the path exists |
| 2.10 | Unary `+` by token, not substring | **Accepted** (D3) |
| 2.11 | Follow imports | **Widened instead** (D4): the reach is **all of `src`**, not one feature directory, so a helper `amount.ts` imports is caught by name wherever it lives |

## 2 · Decisions (frozen)

| # | Decision |
|---|---|
| D1 | **End to end on the screen**, one invoice each: `2^53 - 1`, `2^53`, `2^53 + 1`, `2^53 + 2` at 0 and at 6 decimals; 30 digits at 18; `2^256 - 1` (78 digits) at 18 and at 0; `"300000"` at 6 → `0.3`; `"100000"` at 6 plus `"200000"` at 6 shown as `0.1` and `0.2` (no float sum anywhere). The Amount text equals the string expected from the received digits |
| D2 | **Spies** on `Number`, `parseInt`, `parseFloat`, `Number.parseInt`, `Number.parseFloat`, installed after the token is retained and restored right after arrival. A call is recorded if any argument's `String()` contains three or more consecutive digits from the received amount. A sentinel case proves a spy records a slice (it calls `Number(amount.slice(0, 5))` itself) |
| D3 | **Source scan** of each module on the list, with comments, string literals and template text removed: no `Number(`, `Number.`, `parseInt`, `parseFloat`, `Math.`, `toFixed`, `toPrecision`, `toLocaleString`, `Intl.NumberFormat`; no unary `+` or `-` before an amount identifier (an operator with no operand to its left); no `*`, `/`, `%`, `-` or `+` with an amount identifier as an operand. `BigInt` is allowed |
| D4 | **Reach:** every production `.ts`/`.tsx` under `src` whose stripped source has an identifier matching `/amount/i`. Today: `features/invoices/InvoicesScreen.tsx`, `features/invoices/amount.ts`, and `i18n/catalogue.ts` (the key `amountLabel`, copy only, which is excused by name with that reason and is not scanned for arithmetic). The list is asserted equal, so T100+ must add their modules |
| D5 | **A JSON number on the wire:** `1500000`, `9007199254740993` (arrives as `9007199254740992`) and `1e21`, each fail the read; the could-not-load line is shown; no run of three or more of the number's digits, as sent or as parsed, is on the screen |
| D6 | Named suite `features/invoices/invoiceAmountRenderedAsDecimalStringOnly.test.tsx`; `tasks.md` records T99 |
