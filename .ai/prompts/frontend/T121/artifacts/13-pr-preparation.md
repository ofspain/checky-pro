<!-- MODEL: Claude Opus 5.5 — Phase 13 (PR Preparation). -->

# frontend · T121 · Phase 13 — PR Preparation

| | |
|---|---|
| **Consumes** | `12-specification-verification.md` — **PASS** |
| **Status** | **CLOSED — PASS** |

## Commit title

```
frontend(T121): a flagged payment opens with the address-poisoning warning (R55)
```

## Commit message

```
The payment reader requires addressPoisoningFlag as a boolean. When it is
true, the payment's entry opens with a warning that the sender's address
closely resembles one seen before for this invoice. The server's flag
alone decides; no address is compared, named, or called fraud.
```

## Files

- `features/invoices/InvoiceDetailScreen.tsx`: the reader and the warning.
- `i18n/catalogue.ts`: `invoice.addressPoisoningWarning`.
- `features/invoices/addressPoisoningFlagShowsWarningOnPaymentAndReceipt.test.tsx`: new, 19 cases.
- The key pin.

## Verification

| Check | Result |
|---|---|
| `tsc` | 0 |
| `oxlint` | 0 |
| Whole suite | **3789/3789** |
| Harness | 11/11 killed |
| Per-case | **19/19** |

## Follow-up

**FU-T121-1 (backend):** the flag is never raised. crypto's `AddressPoisoningDetector` is unwired, and
`chain.tx.finalized` omits the flag.
