<!-- MODEL: Claude Opus 5.5 — Phase 13 (PR Preparation). -->

# frontend · T122 · Phase 13 — PR Preparation

| | |
|---|---|
| **Consumes** | `12-specification-verification.md` — **PASS** |
| **Status** | **CLOSED — PASS** |

## Commit title

```
frontend(T122): a flagged payment's receipt announces the same address-poisoning warning (R55)
```

## Commit message

```
The receipt carries no flag, so the view keeps its own payment's from
the read it already makes, and announces the T121 warning after the
status line. An unreadable payment adds nothing; the signed rows and
the two reads are unchanged.
```

## Files

- `features/invoices/ReceiptScreen.tsx`: the flag and the warning.
- `features/invoices/addressPoisoningWarningOnReceipt.test.tsx`: new, 13 cases.

## Verification

| Check | Result |
|---|---|
| `tsc` | 0 |
| `oxlint` | 0 |
| Whole suite | **3802/3802** |
| Harness | 12/12 killed, two passes |
| Per-case | **13/13** |
