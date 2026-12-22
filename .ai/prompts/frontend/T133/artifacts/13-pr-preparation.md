<!-- MODEL: Claude Opus 5.5 — Phase 13 (PR Preparation). -->

# frontend · T133 · Phase 13 — PR Preparation

| | |
|---|---|
| **Consumes** | `12-specification-verification.md` — **PASS** |
| **Status** | **CLOSED — PASS** |

## Commit title

```
frontend(T133): pin whole amounts for zero-decimal tokens, shown and typed (R37)
```

## Commit message

```
Test only. The list, the detail and the receipt show a zero-decimal amount
whole, zeros kept. A typed amount with more places than the token has is
refused and nothing is sent. Before, taking zeros past the decimals would have
turned a typed 5.0 at 0 decimals into an invoice for 50, and no case failed.
```

## Files

- **New suite:** `features/invoices/zeroDecimalTokenShowsWholeAmount.test.tsx`, 22 cases. Nothing else changed.

## Verification

Whole suite 4041/4041, `tsc` 0, `oxlint` 0. Harness 12/12 and the canary; row 2 only this suite kills.
