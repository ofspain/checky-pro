<!-- MODEL: Claude Opus 5.5 — Phase 13 (PR Preparation). -->

# frontend · T132 · Phase 13 — PR Preparation

| | |
|---|---|
| **Consumes** | `12-specification-verification.md` — **PASS** |
| **Status** | **CLOSED — PASS** |

## Commit title

```
frontend(T132): pin the scaling path to string and bigint arithmetic (R37, L7)
```

## Commit message

```
Test only. The scaler and each file using it are parsed, and every numeric
operation in them must be one of 25 written down, whatever its variable is
called. The detail, the receipt and the create form are watched for
conversions as they run. Five conversions passed every invoice case before.
```

## Files

- **New suite:** `features/invoices/amountScalingUsesNoNumberType.test.tsx`, 17 cases. Nothing else changed.

## Verification

Whole suite 4019/4019, `tsc` 0, `oxlint` 0. Harness 13/13 and the canary; eight rows only this suite kills.
