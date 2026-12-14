<!-- MODEL: Claude Opus 5.5 — Phase 4 (Human Approval: frozen brief). -->

# frontend · T100 · Phase 4 — Human Approval (frozen)

| | |
|---|---|
| **Consumes** | `03-design-challenge.md` (Kimi 2.7): "do not freeze until OQ-T100-1 is owner-resolved and 2.2-2.4 are clarified" |
| **Owner items** | **OQ-T100-1** frozen on the spec's own evidence, open to the owner's override (§3) |

## 1 · Kimi's findings, checked

| § | Finding | Verdict |
|---|---|---|
| 2.1 | OQ-T100-1 needs the owner before freezing | **Frozen on the spec, flagged for the owner** (§3). The spec already places a detail view: `design.md:146` (author-confirmed 2026-10-19) declares `/app/invoices/:id` as the `invoice.created` email target. `tasks.md:198` (T103, "selecting a list row opens its detail view") presumes the view exists. `tasks.md:173-174` says 100 and 101 come from the payment's `amountDiscrepancy`, which only `…/payments` returns, a per-invoice read. Nothing in the spec puts payments in the list |
| 2.2 | A payments failure must not hide the invoice | **Accepted, with one change** (D5): the invoice renders, and the shortfall is absent. **But not silently:** a line "The payments could not be loaded." is shown, because with nothing said, an UNDERPAID invoice with no shortfall reads as "nothing owed" |
| 2.3 | The shortfall condition | **Accepted** (D3). **Checked:** `PaymentResponse.amount` is `nullable` ("Null until finality reports it", `payments.yaml`) |
| 2.4 | The payment's decimals may differ from the invoice's | **Accepted** (D3): a mismatch means no shortfall |
| 2.5 | `baseUnitDifference` should be signed | **Rejected, for a different exactness** (D4). `scaleBaseUnits` takes a digit string; a sign would need a second scaling path for a value no screen shows. The function takes `(larger, smaller)` and returns their difference, or `null` when `smaller > larger`. T101 calls it with the operands swapped |
| 2.6, 2.12 | Validate the `:id` before any request | **Already AC4**; made exact in D6 |
| 2.7 | Distinguish malformed from 404 | **Accepted** (D6) |
| 2.8 | An invalid invoice body fails the screen; an invalid payments body only the shortfall | **Accepted** (D5) |
| 2.9 | Payments read for every state | **Already OQ-T100-4**; frozen in D2 |
| 2.10 | Which modules join `AMOUNT_MODULES` | **Half right.** `amount.ts` is **already on the list** (T98's scaler, `invoiceAmountRenderedAsDecimalStringOnly.test.tsx:270`). Only the new screen joins it, plus any new module whose stripped code names an amount (D7) |
| 2.11 | Catalogue keys | **Accepted** (D8), as labels only; amounts are never in copy |
| 2.13 | "Blocked on Q2" | **Already resolved in the spec:** `tasks.md:171-172`, the note of 2026-10-21, "every 'Blocked on Q2' in units 98–133 predates Q2's resolution and no longer applies" |

## 2 · Decisions (frozen)

| # | Decision |
|---|---|
| D1 | **Route.** `/app/invoices/:id` (already in `AUTHENTICATED_ROUTE_PATHS`) gets its element: MERCHANT sees `InvoiceDetailScreen`; everyone else is sent home, through the same gate as the list (`useCanSeeInvoices`). The heading ("Invoice") is focused on arrival. T103 then owns only the list's link |
| D2 | **Reads.** With a valid `:id`, `GET '/api/v1/invoices/{invoiceUuid}'` and `GET '/api/v1/invoices/{invoiceUuid}/payments'`, both with `params.path: { invoiceUuid }`, both on arrival, for every state. A `current` flag guards both |
| D3 | **The shortfall** is shown only when all of these hold: the payments read gave a valid array of **exactly one** payment; its `amountDiscrepancy` is `"UNDERPAID"`; its `amount` is a digit string; its `tokenDecimals` equals the invoice's; and its amount is **strictly less** than the invoice's (a `BigInt` comparison). Then "Paid" shows its amount and "Short by" shows invoice − payment, both scaled by `scaleBaseUnits` with the invoice's decimals. Otherwise there is no shortfall line and no guess |
| D4 | **`baseUnitDifference(larger, smaller): string | null`** in `amount.ts`: both digit strings; `BigInt(larger) - BigInt(smaller)`, returned as its decimal string, or `null` when negative. Never `Number`. Exact at `2^256 - 1`. **T99's scan must accept it** (BigInt allowed, D3 of T99): measured in Phase 5, not assumed |
| D5 | **Failures.** The invoice read decides the screen: a 404 → "No invoice was found."; 403, 500, transport, a non-200 2xx, an invalid body → "The invoice could not be loaded."; 401 is the boundary's. The payments read decides only its own line: any failure or invalid body → the invoice renders, no shortfall, and "The payments could not be loaded." |
| D6 | **A malformed `:id`** (not `isValidUuid`, or with surrounding space): "No invoice was found." and **no request of either kind**. A 404 with a valid `:id` gives the same line after exactly one invoice GET. An upper-case UUID is valid (the server answers 200, measured) |
| D7 | **Reach.** `features/invoices/InvoiceDetailScreen.tsx` joins `AMOUNT_MODULES`, scanned. So does any other new module whose stripped code names an amount, each with its reason |
| D8 | **Copy.** `invoice.*` catalogue keys: heading, the field labels (Reference, State, Amount, Token, Chain, Pay to, Created, Expires), `paidLabel` "Paid", `shortByLabel` "Short by", loading, failed, `notFound` "No invoice was found.", `paymentsFailed` "The payments could not be loaded.". States and values reuse T98's keys and helpers |
| D9 | Named suite `features/invoices/underpaymentDiscrepancyShown.test.tsx`; `tasks.md` records T100. **Out of scope:** the list's link (T103), the excess (T101), the payments list (T105+), receipts |

## 3 · For the owner

**OQ-T100-1 — where the shortfall is shown.** Frozen as **the invoice detail screen** (`/app/invoices/:id`), which
T100 builds. The list keeps "Underpaid" by name, and T103 adds only the link from a row. The alternative is a
payments read per underpaid row in the list: one request per discrepant invoice, each row with its own loading and
failure. That is additive later if wanted. **Say so before Phase 6 lands if you want the list instead.**

**Carried:** OQ-T98-7, FU-T98-1, FU-T97-1, FU-T93-1, FU-T90-1, FU-T89-2, OQ-T89-3, FU-T89-1, OQ-T85-4, OQ-T87-3,
OQ-T85-3, OQ-T83-4, OQ-T82-1, FU-T39-1.
