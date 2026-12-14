<!-- MODEL: Claude Opus 5.5 — Phase 0 (Repository Understanding). -->

# frontend · T99 · Phase 0 — Repository Understanding

| | |
|---|---|
| **Task** | T99 — Invoice amount is a decimal string (R31, L7) |
| **Statement** | *"Invoice amount is a decimal string. The amount renders from the string as received and never as a JS number. Verifies `invoiceAmountRenderedAsDecimalStringOnly`. Cites R31, L7. Blocked on Q2."* (`tasks.md:194`) |
| **Unblocked** | the `tasks.md:170` note (Q2 resolved 2026-10-21) |
| **Builds on** | **T98** (closed `90375827`), which already reads and shows the amount |

## 1 · What T98 left in place

| Piece | What it does to the amount |
|---|---|
| `InvoicesScreen.tsx` `readInvoices` | refuses the whole list unless `amount` is a `string` matching `^[0-9]+$`. A JSON number, a point, a sign, a space or an empty string all fail the read (T98 AC5) |
| `amount.ts` `scaleBaseUnits` | string padding and slicing only; T98's source scan pins that the only arithmetic is on counts (`decimals + 1`, `padded.length - decimals`) |
| the render | `{scaleBaseUnits(invoice.amount, invoice.tokenDecimals)}`, once |
| the generated type | `payments.ts`: `amount: string` |

**Measured in `src` (2026-12-14):** `amount` appears in exactly those two production modules. Nothing in `src` calls
`Intl.NumberFormat` or `toLocaleString`.

## 2 · Measured live (2026-12-14)

| Request | Result |
|---|---|
| `GET /api/v1/invoices` raw body | every `amount` is a **quoted** JSON string: `"9007199254740993"`, `"123456789012345678901234567890"` |
| create with **an unquoted JSON number** `12345678901234567890123` | `201`, and the list returns it **quoted and exact**: `"12345678901234567890123"`. The server parses it without loss (FU-T98-1 already records that a number is accepted) |

So the wire never carries a JSON number for an invoice amount. If one did, `JSON.parse` would make it a lossy `Number`
before any SPA code saw it, and the reader refuses it.

## 3 · Unknowns

| # | |
|---|---|
| U1 | **What T99 adds over T98.** T98's suite already proves the reader refuses a numeric amount, that 2^53 + 1 and 30 digits survive, and that `amount.ts` touches no `Number`. T99's named test is a different claim: **the path from the wire to the screen**, not one module |
| U2 | **"As received" vs scaling.** `agents.md:70-72` requires scaling every displayed amount, so "as received" cannot mean "unscaled". It reads as "the received string is the only source": no parse, no re-serialisation |
| U3 | **Locale formatting.** No grouping separators are shown (`1234567.5`). `Intl.NumberFormat` can format a decimal string exactly in current engines, but the catalogue is English-only and no requirement asks for grouping |
| U4 | **Future amounts.** T100-T133 will add discrepancy, payment, receipt and export amounts. A guard written now can cover them as they land |
