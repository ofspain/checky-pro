<!-- MODEL: Claude Opus 5.5 — Phase 13 (PR Preparation). -->

# frontend · T115 · Phase 13 — PR Preparation

| | |
|---|---|
| **Consumes** | `12-specification-verification.md` — **PASS** |
| **Status** | **CLOSED — PASS** |

## Commit title

```
frontend(T115): a receipt whose payment was held after attestation shows the hold beside it (R34)
```

## Commit message

```
The receipt view reads its own payment's state and announces "Payment
status: On hold" (or "Attested") beside the unchanged signed fields; a
status it cannot read is said to be unknown, never attested. A held
payment with a receipt links it from the invoice. Bodies are built:
payment-service never yet enters HELD after ATTESTED (FU-T115-1).
```

## Files

| Production | Tests |
|---|---|
| `ReceiptScreen.tsx`, `InvoiceDetailScreen.tsx` (`readPayments` exported; the link), `i18n/catalogue.ts` | `receiptShowsHoldAfterAttestedReorg.test.tsx` (new, 17); T114's request pin (D4); T108's no-link pin narrowed; two census pins |

## Verification

| Check | Result |
|---|---|
| `tsc` | 0 |
| `oxlint` | 0 |
| Whole suite | **3734/3734** |
| Harness | 14/14 killed |
| Per-case | **17/17** |
