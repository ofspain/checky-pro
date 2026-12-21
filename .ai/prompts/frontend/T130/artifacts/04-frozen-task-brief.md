<!-- MODEL: Claude Opus 5.5 — Phase 4 (Freeze). -->

# frontend · T130 · Phase 4 — Frozen Brief

**OQ-T130-1 is frozen as (a), tests only**: the user replied "kimi done" after being told that would freeze it. Open to
override.

## 1 · Kimi's findings

| # | Verdict |
|---|---|
| 2.1 tests only; 2.6 owner; 2.9 process | **accepted** |
| 2.2 same digits, different decimals, six states | **accepted, amended.** Expected values are written out, never computed with `scaleBaseUnits`: that would compare the scaler with itself |
| 2.3 a local conversion watch | **accepted, amended.** Restored in a `finally`, as T99's is: `Number` must not stay wrapped while the assertions run |
| 2.4 raw JSON, eight shapes, three places | **accepted, extended**: a quoted exponent, a null, and the right digits inside an array, which a regex alone would let through |
| 2.5 the saved file | **accepted**. T129's review changed nothing in `ExportForm`, so AC4 stands |
| 2.7 REACHED | **accepted, amended.** A refused list has no list element to assert; the heading and the one request are the evidence |
| 2.8 "only first or last row checked" is killed by AC1 | **wrong.** AC1's amounts are all good, so it passes either way. **AC3** kills it, by the bad row's place |

## 2 · Decisions

- **D1** One new suite, `historyAmountsAreDecimalStrings.test.tsx`. No production or existing test change.
- **D2** AC1-AC5 of 01, as amended above.
- **D3** The harness mutates `InvoicesScreen.tsx` and `ExportForm.tsx`. Rows that no earlier suite kills are named in 07.
