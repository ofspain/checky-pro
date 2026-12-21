<!-- MODEL: Claude Opus 5.5 — Phase 13 (PR Preparation). -->

# frontend · T130 · Phase 13 — PR Preparation

| | |
|---|---|
| **Consumes** | `12-specification-verification.md` — **PASS** |
| **Status** | **CLOSED — PASS** |

## Commit title

```
frontend(T130): pin every history amount as a decimal string (R36, L7)
```

## Commit message

```
Test only. A mixed list is scaled row by row with no numeric conversion; a
bad amount fails the list wherever it is; an export's amounts reach the file
with the digits the server sent.
```

## Files

- **New suite:** `features/invoices/historyAmountsAreDecimalStrings.test.tsx`, 17 cases. Nothing else changed.

## Verification

Whole suite 3966/3966, `tsc` 0, `oxlint` 0 (Kimi, Phase 11). Harness 13/13 and the canary; five rows only this suite kills.
