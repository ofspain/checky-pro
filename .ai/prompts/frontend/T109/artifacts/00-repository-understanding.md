<!-- MODEL: Claude Opus 5.5 — Phase 0 (Repository Understanding). -->

# frontend · T109 · Phase 0 — Repository Understanding

## 1 · What already asserts "HELD is never pending" (per "nothing asserts this vs HERE")

| Surface | Case | Covers |
|---|---|---|
| Invoice list, state word | `invoiceListShowsStatesAndDecimalStringAmounts.test.tsx:264` | HELD reads "On hold" |
| Invoice catalogue | `…:273` | no `invoices.*` key or value contains "pending" |
| Payment entry, minimal HELD | `paymentForwardPathRendersInOrder.test.tsx:243` | no /pending/i in the container |
| Payment entry, held predecessors | `heldFromAnyStateShown.test.tsx` AC3 | no "Finalized, receipt pending" in five held entries |
| FINALIZED only | `paymentForwardPathRendersInOrder.test.tsx:222` | "pending" appears for FINALIZED and nowhere else (SEEN, ATTESTED) |

## 2 · What nothing asserts

1. **The invoice detail screen, whole, for a held invoice.** The detail renders the invoice's state
   (`InvoiceDetailScreen.tsx:155`, `STATE_KEYS`) and each payment's status (`:206`). No case renders a **HELD invoice
   with a HELD payment**, the pair the server actually produces (T108 00 §2, live), and checks the whole screen,
   live region included.
2. **The `paymentState` catalogue group.** T98's scan covers `invoices.*` only. Nothing asserts that among the
   payment words only `finalizedStatus` says "pending". A new HELD-adjacent key could add it unseen.

## 3 · Live evidence

T108's capture (2026-12-19): invoice `state` HELD, payment `state` HELD (FINALIZED → HELD, blocked sender). Reused
verbatim.
