<!-- MODEL: Claude Opus 5.5 — Phase 13 (PR Preparation). -->

# frontend · T119 · Phase 13 — PR Preparation

| | |
|---|---|
| **Consumes** | `12-specification-verification.md` — **PASS** |
| **Status** | **CLOSED — PASS** |

## Commit title

```
frontend(T119): a payment's confirmation count, shown truthfully before finality (R39)
```

## Commit message

```
A WATCHING, SEEN or CONFIRMING payment shows "Confirmations" with the
server's count as its own digits. From FINALIZED on none is shown: the
chain's finalized marker decides, and the server resets the count to 0
there (FU-T119-1). A missing or malformed count fails the read; a
count-only change announces nothing; no unknown-token condition exists.
```

## Files

- `features/invoices/InvoiceDetailScreen.tsx`: the reader and the count field.
- `i18n/catalogue.ts`: `invoice.confirmationsLabel`.
- `features/invoices/unknownTokenAndConfirmationCountShownTruthfully.test.tsx`: new, 17 cases.
- **Pins grown, none loosened:**
  - T105 `statusOf`;
  - T106 AC1 and AC2;
  - `NOT_SESSION_STATE`;
  - the key pin.

## Verification

| Check | Result |
|---|---|
| `tsc` | 0 |
| `oxlint` | 0 |
| Whole suite | **3759/3759** |
| Harness | 13/13 killed |
| Per-case | **17/17** |

## Follow-up

**FU-T119-1 (backend):** payment-service writes `confirmations = 0` at FINALIZED, because crypto omits the count from
`chain.tx.finalized`.
