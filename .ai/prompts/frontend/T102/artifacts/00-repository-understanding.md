<!-- MODEL: Claude Opus 5.5 — Phase 0 (Repository Understanding). -->

# frontend · T102 · Phase 0 — Repository Understanding

| | |
|---|---|
| **Task** | T102 — Expired invoice (R31) |
| **Statement** | *"Expired invoice. An EXPIRED invoice shows as expired, not as open. Verifies `expiredInvoiceShownAsExpired`. Cites R31. Blocked on Q2."* (`tasks.md:197`) |
| **Unblocked** | `tasks.md:171-174`: "Blocked on Q2" is stale |
| **Builds on** | T98 (the list, `STATE_KEYS`), T100-T101 (the detail screen) |

## 1 · What exists

| Piece | State |
|---|---|
| `InvoicesScreen.tsx` | reads EXPIRED as "Expired" (`STATE_KEYS`, T98); shows **no** pay-to address |
| `InvoiceDetailScreen.tsx` | reads EXPIRED as "Expired"; shows **"Pay to" for every state**, EXPIRED included |
| T98's suite | pins all six state words in the list (`invoiceListShowsStatesAndDecimalStringAmounts.test.tsx:263`) |
| T100's and T101's suites | pin "Expired" on the detail screen with a hand-built body; neither asserts "Pay to" on an EXPIRED invoice |
| payment-service | `InvoiceExpirySweepJob`, cron `0 */5 * * * *`: OPEN → EXPIRED once `expiresAt` has passed **and** no payment is in flight (R5); unregisters the watch first. `markOutcomeIfOpenOrExpired` can still move EXPIRED → PAID/UNDERPAID/OVERPAID for a payment already in flight |

## 2 · Measured live (2026-12-17)

| Step | Result |
|---|---|
| create an invoice for 2.0 at 6 decimals, pay to a fresh address | 201, `OPEN`, `expiresAt` 60 minutes ahead |
| move `expires_at` one minute into the past (`payments.invoices`, local DB only) | GET at 11:01:18 still returns **`OPEN`**: the state is the sweep's, not the clock's |
| wait for the sweep | at 11:05:00 the invoice is **`EXPIRED`**, `updatedAt 11:05:00.179Z`; payments `[]` |
| pay 2.0 to its address, mine 64 blocks (finalized) | the address holds `2000000` on chain; **the invoice stays `EXPIRED` and payments stay `[]`**. The platform never sees the payment |

The EXPIRED body is the suite's fixture. Because `expires_at` was moved by hand, it reads `expiresAt` 11:00:18 before
`createdAt` 11:01:07; the suite keeps the body verbatim and nothing on the screen compares the two.

## 3 · Unknowns

| # | |
|---|---|
| U1 | Whether "not as open" covers the pay-to address. Measured above: an expired invoice's address is a dead end |
| U2 | Whether the SPA should call an OPEN invoice past its `expiresAt` expired. Measured above: the server says OPEN for up to five minutes, and longer with a payment in flight (R5) |
