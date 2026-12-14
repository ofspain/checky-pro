<!-- MODEL: Claude Opus 5.5 — Phase 0 (Repository Understanding). -->

# frontend · T101 · Phase 0 — Repository Understanding

| | |
|---|---|
| **Task** | T101 — Overpayment discrepancy (R31) |
| **Statement** | *"Overpayment discrepancy. An overpaid invoice shows the excess. Verifies `overpaymentDiscrepancyShown`. Cites R31. Blocked on Q2."* (`tasks.md:196`) |
| **Unblocked** | `tasks.md:171-174`: "Blocked on Q2" is stale; 100 and 101 come from the payment's `amountDiscrepancy` |
| **Builds on** | T100: the detail screen, both reads, `shortfallOf`, `baseUnitDifference(larger, smaller)` |

## 1 · What exists

| Piece | State |
|---|---|
| `InvoiceDetailScreen.tsx` | shows an OVERPAID invoice by name with its expected amount, and **no excess**: `shortfallOf` returns null unless the invoice is UNDERPAID |
| `baseUnitDifference` | unsigned by design (T100 D4) so T101 calls it with the operands swapped: payment − invoice |
| `readPayments` | already accepts `amountDiscrepancy: "OVERPAID"` |
| T100's suite | asserts an OVERPAID invoice, and an OVERPAID payment beside an UNDERPAID invoice, show **no** Paid or Short by. T101 must keep the second and turn the first into its own case |

## 2 · Measured live (2026-12-14, T100 Phase 0)

| Request | Result |
|---|---|
| an invoice for 1.0 at 6 decimals, paid 1.5, finalized | invoice `OVERPAID`, amount `"1000000"`; **one** payment, `FINALIZED`, `amount "1500000"`, `amountDiscrepancy "OVERPAID"`, `receiptUuid` null |
| minutes later | still `FINALIZED`, no receipt (R17: only a payment that satisfies its invoice is attested) |

## 3 · Unknowns

| # | |
|---|---|
| U1 | The words: "Paid" again, and "Over by" (the excess) |
| U2 | Whether T100's helper is generalised (one function, both directions) or a second helper is added |
| U3 | Whether the screen should say anything about what happens to the excess (a refund). The spec says nothing |
