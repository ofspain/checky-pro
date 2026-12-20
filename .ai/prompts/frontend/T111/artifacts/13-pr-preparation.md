<!-- MODEL: Claude Opus 5.5 — Phase 13 (PR Preparation). -->

# frontend · T111 · Phase 13 — PR Preparation

| | |
|---|---|
| **Consumes** | `12-specification-verification.md` — **PASS** |
| **Status** | **CLOSED — PASS** |

## Commit title

```
frontend(T111): a payment held before attestation reads "On hold, no receipt issued", naming no reason (R56)
```

## Commit message

```
A HELD payment with no receipt (the contract's "null until attested") now
reads "On hold, no receipt issued", in its entry and in the live
announcement; one with a receipt keeps "On hold". Nothing on the screen
hints at a reason, and the blocked sender's address is never shown.
```

## Files

| Production | Tests |
|---|---|
| `features/invoices/paymentState.ts` (`statusKey`), `InvoiceDetailScreen.tsx`, `i18n/catalogue.ts` | `features/invoices/heldWithoutReceiptShowsNeutralCopyRevealingNoReason.test.tsx` (new, 12); the T105/T108/T110 pins on a no-receipt HELD's words; the design-suite key pin |

## Verification

- `tsc` 0, `oxlint` 0.
- Whole suite **3666/3666**.
- Harness: 11 rows, 10/10 killed.
- Per-case coverage: **12/12**.
