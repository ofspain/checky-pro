<!-- MODEL: Claude Opus 5.5 — Phase 0 (Repository Understanding). -->

# frontend · T131 · Phase 0 — Repository Understanding

Started while T130 finishes. T131 does not depend on it. Read from source, and measured with mutants; Docker is down.

## 1 · The task

`tasks.md:241`: "A base unit scales by its token decimals before display. Verifies
`baseUnitAmountsScaledByTokenDecimalsWithoutNumber`. Cites R37, L7." Q2 is resolved. T98 built the scaler (`amount.ts`) and
left it to T131-T133 "as their own subject" (T98 `12`, OQ-T98-1).

## 2 · Every place an amount is displayed

| Display | Code | Decimals from |
|---|---|---|
| List, Amount | `InvoicesScreen.tsx` | the row |
| Detail, Amount | `InvoiceDetailScreen.tsx:224` | the invoice |
| Detail, Paid | `:229` | the invoice; a payment with other decimals gives no discrepancy (`:103`) |
| Detail, Short by / Over by | `:232` | the invoice |
| Receipt, Amount | `ReceiptScreen.tsx:124` | the receipt |
| Receipt, base units | `:125` | **unscaled on purpose**, labelled as the signed base units (T114) |
| Export file | the server's bytes | base units, as OQ-T129-1 (a) froze |

Notification text is formatted by the notification service in human units (`V14__seed_payment_templates_v2.sql:9`).

## 3 · Measured: two displays can ignore the token's decimals unnoticed

Each display was changed to scale by a fixed **6**, and every invoice suite run (595 cases):

| Display | Result |
|---|---|
| Detail, Paid | caught (8 cases) |
| Detail, Short by / Over by | caught (8 cases) |
| **Detail, Amount** | **not caught: 595/595 pass** |
| **Receipt, Amount** | **not caught: 595/595 pass** |

Production is right today. A regression on either would show 1 token of an 18-decimal coin as 1,000,000,000,000 on a
signed receipt, and no test would fail.
