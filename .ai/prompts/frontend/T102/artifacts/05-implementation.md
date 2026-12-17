<!-- MODEL: Claude Opus 5.5 — Phase 5 (Implementation). -->

# frontend · T102 · Phase 5 — Implementation

## 1 · Changed

| File | Change |
|---|---|
| `features/invoices/InvoiceDetailScreen.tsx` | the "Pay to" row renders only when `invoice.state !== 'EXPIRED'` (D2), with a two-line comment citing `payment-service/design.md:27` |

Nothing else in production. No key (D2), no route, no reader, no scan list changes. `InvoicesScreen.tsx` already reads
EXPIRED as "Expired" and shows no address.

## 2 · Deviations

None.

## 3 · Measured

| Claim | Measurement |
|---|---|
| The live EXPIRED body (D4) | 00 §2: created 11:01:07, `expires_at` moved back, swept at 11:05:00; payments `[]`. The suite's fixture is that body, verbatim |
| The address is a dead end (D2's reason) | 00 §2: 2.0 paid to it and 64 blocks mined; the chain balance is `2000000`; the invoice stays EXPIRED, payments `[]` |
| Neither screen reads the clock (D5) | `grep` of both files: no `Date`, `performance` |

## 4 · Older suites edited

None. The 04 §1 audit (2.5) found no "Pay to" assertion on an EXPIRED invoice; the whole suite confirms it.
