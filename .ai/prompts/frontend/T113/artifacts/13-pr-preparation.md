<!-- MODEL: Claude Opus 5.5 — Phase 13 (PR Preparation). -->

# frontend · T113 · Phase 13 — PR Preparation

| | |
|---|---|
| **Consumes** | `12-specification-verification.md` — **PASS** |
| **Status** | **CLOSED — PASS** |

## Commit title

```
frontend(T113): FINALIZED's "finalized, receipt pending" is pinned to the spec's own words (R33)
```

## Commit message

```
Tests only. The phrase is read from R33 and agents.md at test time; the
two must agree, the catalogue must be it in sentence case, and the live
FINALIZED payment must show it as its single status, so neither the spec
nor the copy can drift alone.
```

## Files

- `features/invoices/finalizedShowsReceiptPendingCopy.test.tsx`: new, 4 cases.
- No production change.

## Verification

| Check | Result |
|---|---|
| `tsc` | 0 |
| `oxlint` | 0 |
| Whole suite | **3682/3682** |
| Harness | 5 rows, 4/4 killed, plus 2 by hand |
| Per-case | **4/4** |
