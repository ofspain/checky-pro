<!-- MODEL: Claude Opus 5.5 — Phase 13 (PR Preparation). -->

# frontend · T106 · Phase 13 — PR Preparation

| | |
|---|---|
| **Consumes** | `12-specification-verification.md` — **PASS** |
| **Status** | **CLOSED — PASS** |

## Commit title

```
frontend(T106): a payment moved back by a chain reorganisation says so, and when (R32, L8)
```

## Commit message

```
A payment whose reorgedAt is set shows "Moved back by a chain
reorganisation" with the time, in whatever state it is now. It names no
earlier state, which the payment does not carry. The step list still marks
only the current step. An absent reorgedAt means not reorged (the contract
does not require it); any non-string fails the payments read.
```

## Files

| Production | Tests |
|---|---|
| `features/invoices/InvoiceDetailScreen.tsx`, `i18n/catalogue.ts` | `features/invoices/stateMachineShowsReorgReversalsTruthfully.test.tsx` (new, 13); design-system key pin |

## Verification

- `tsc` 0 and `oxlint` 0.
- Whole suite: **3623/3623**.
- Harness: 14 rows, 13/13 killed.
- Per-case coverage: **13/13**.

## Carried

**Owner:**
- OQ-T106-1, open to override.
- OQ-T105-1, open to override.
- OQ-T104-1.
- OQ-T104-2.
- OQ-T98-7.

**Backend:** FU-T105-1. The CONFIRMING → SEEN body is built from code until the confirmation race is fixed.
