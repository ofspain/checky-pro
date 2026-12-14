<!-- MODEL: Claude Opus 5.5 — Phase 0 (Repository Understanding). -->

# frontend · T100 · Phase 0 — Repository Understanding

| | |
|---|---|
| **Task** | T100 — Underpayment discrepancy (R31) |
| **Statement** | *"Underpayment discrepancy. An underpaid invoice shows the shortfall. Verifies `underpaymentDiscrepancyShown`. Cites R31. Blocked on Q2."* (`tasks.md:195`) |
| **Unblocked** | `tasks.md:170` note: "Under- and overpayment (100, 101) come from the payment's `amountDiscrepancy` (`UNDERPAID`/`OVERPAID`)" |
| **Builds on** | T98 (list, payments client, `scaleBaseUnits`), T99 (the amount scan, whose reach list T100 must join) |

## 1 · What exists

| Piece | State |
|---|---|
| `/app/invoices` | T98's list: state "Underpaid" by name, the invoice's expected amount; **no shortfall** (the invoice carries none) |
| `/app/invoices/:id` | declared in `AUTHENTICATED_ROUTE_PATHS` since task 40, **no element**; it is the `invoice.created` email link's target (`design.md` note of 2026-10-19) |
| `GET /api/v1/invoices/{invoiceUuid}` and `…/payments` | in the generated client (T98), not yet called |
| `scaleBaseUnits` | string shifting; `BigInt` allowed by `agents.md` and by both amount scans since T99 |

## 2 · Measured live (2026-12-14)

| Request | Result |
|---|---|
| an invoice for 2.0, paid 1.0, finalized | invoice `UNDERPAID`, amount `"2000000"`; **one** payment: `FINALIZED`, `amount "1000000"`, `amountDiscrepancy "UNDERPAID"`, `receiptUuid` null |
| an invoice for 1.0, paid 1.5 | `OVERPAID`; one payment, `amount "1500000"`, `amountDiscrepancy "OVERPAID"` |
| **a second payment of 1.0 to the underpaid invoice's address** | **ignored**: the invoice keeps one payment. Owner decision Q2 (payment-service, 2026-10-11): strictly one transaction per invoice; the watch is unregistered on the first `SEEN` |
| the discrepant payments, minutes later | still `FINALIZED`, no receipt. **By design:** R17 attests only a payment that "satisfies its invoice" |
| `GET /invoices/{uuid}` and `…/payments`: own | 200 |
| another merchant's, an unknown UUID | **404** `not-found`, "Invoice not found", identical for both |
| a malformed UUID | **400** `malformed-request-parameter` |
| an upper-case UUID | 200, the same invoice |
| an OPEN invoice's payments | `[]` |

## 3 · Unknowns

| # | |
|---|---|
| U1 | **Where the shortfall is shown.** The list has no payment data; adding it means one more read per underpaid invoice. The detail route exists, is the email target, and has no screen |
| U2 | **The arithmetic.** shortfall = invoice amount − payment amount, in base units. `BigInt` subtraction is exact and allowed (`agents.md:70-72`); the result is then scaled |
| U3 | **More than one payment.** Q2 makes it one, but the SPA cannot assume the server never sends two |
| U4 | Whether T100 owns the detail SCREEN, with T103 owning only the list's link to it |
