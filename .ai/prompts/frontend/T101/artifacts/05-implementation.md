<!-- MODEL: Claude Opus 5.5 — Phase 5 (Implementation). -->

# frontend · T101 · Phase 5 — Implementation

| | |
|---|---|
| **Consumes** | `04-human-approval.md` (frozen D1-D6) |
| **Gates** | `tsc` 0; `oxlint` 0; whole suite **3476 / 3476**, 85 files (3449 + T101's 27) |

## 1 · Production

| File | Change |
|---|---|
| `features/invoices/InvoiceDetailScreen.tsx` | `shortfallOf` → **`discrepancyOf`** (D1): the invoice must be UNDERPAID or OVERPAID; one payment; **its mark equal to the invoice's state**; an amount; the invoice's decimals; a positive difference in the marked direction. The second field's label is chosen by kind. The screen's own `invoice.state === 'UNDERPAID'` gate moved inside the function |
| `i18n/catalogue.ts` | `invoice.overByLabel` "Over by" (D2) |

`amount.ts` is unchanged: `baseUnitDifference(payment.amount, invoice.amount)` is the excess.

## 2 · Deviations

None. **T100's suite is unchanged and passes** (89 / 89), as D6 said.

## 3 · Measured

| Claim | Measurement |
|---|---|
| The live shapes (D5) | 2026-12-17: an invoice for 1.0 at 6, paid 1.5, finalized. Both OVERPAID; the payment `FINALIZED`, `receiptUuid` null. The bodies are the suite's fixture, verbatim |
| The hand-written values | `2^256 − 1` and `2^256 − 2` at 18, `10^29` at 18, `2^53 + 1` at 6 and 0: recomputed with Python's `Decimal` at 200 digits, equal |
| The stack | anvil's `state.json` was **truncated again** (11.4 MB, last written 2026-12-15), the same failure as 2026-12-14. Moved aside to `state.json.corrupt-2026-12-17`; anvil, chain-init and the services restarted clean |

## 4 · Older suites edited

`screensRenderThroughDesignSystemPrimitivesOnly`: +`invoice.overByLabel` in the key pin. Nothing else.
