<!-- MODEL: Claude Opus 5.5 — Phase 0 (Repository Understanding). -->

# frontend · T130 · Phase 0 — Repository Understanding

**Started while T129 waits at its Phase 8 gate, at the owner's request.** T130 needs nothing from that review except where
§3 says. Read from source only; Docker is down.

## 1 · The task

`tasks.md:240`: "Every history amount renders as a decimal string. Verifies `historyAmountsAreDecimalStrings`. Cites R36,
L7. Blocked on Q2." Q2 is resolved. "History" is the invoice list and the export (`tasks.md:186`).

## 2 · What exists

| Piece | Fact | Source |
|---|---|---|
| Server | sends `amount` as `toPlainString()` of a `NUMERIC(78,0)`: digits only, never an exponent | `InvoiceResponse.from`; `V1__payments_baseline.sql:15` |
| Reader | an amount that is not a string of digits fails the whole read | `InvoicesScreen.tsx`, `readInvoices` |
| Display | `scaleBaseUnits(invoice.amount, invoice.tokenDecimals)`, string shifting | `InvoicesScreen.tsx:140`, `amount.ts` |
| Export | the server's CSV, saved unchanged | `ExportForm.tsx` (T129) |

## 3 · What is already pinned, and what is not

| Claim | Where | Gap |
|---|---|---|
| one amount, 27 values up to `2^256 - 1` | T98 AC4, T99 AC1 | one or two rows at a time |
| no `Number` conversion while rendering | T99 AC2 (spies), AC3 (scan) | one row at a time |
| a malformed amount fails the read | T98 AC5, T99 AC4 | **only when it is the sole row**. The one mixed-list case has a bad *state* |
| each row scaled by its own decimals | T98's bounds case, incidentally | never the same digits under different tokens |
| the export's bytes are unchanged | T129 AC3 | the bytes hold no amount |

**No production gap was found.** The word this task adds to T98 and T99 is **every**.
