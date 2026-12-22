<!-- MODEL: Claude Opus 5.5 — Phase 13 (PR Preparation). -->

# frontend · T131 · Phase 13 — PR Preparation

| | |
|---|---|
| **Consumes** | `12-specification-verification.md` — **PASS** |
| **Status** | **CLOSED — PASS** |

## Commit title

```
frontend(T131): pin every displayed amount to its own token's decimals (R37, L7)
```

## Commit message

```
Test only. The list, the detail's Amount, Paid and difference, and the
receipt's Amount are each shown at 0, 2, 6, 8, 18 and 255 decimals; the
scaler is checked at its edges; a scan finds any amount rendered another way.
The detail's and the receipt's Amount could be scaled by a fixed 6 before,
and no test failed.
```

## Files

- **New suite:** `features/invoices/baseUnitAmountsScaledByTokenDecimalsWithoutNumber.test.tsx`, 36 cases. Nothing else changed.

## Verification

Whole suite 4002/4002, `tsc` 0, `oxlint` 0 (Kimi, Phase 11). Harness 15/15 and the canary; rows 3, 6 and 14 only this suite kills.
