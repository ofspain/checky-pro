<!-- MODEL: Claude Opus 5.5 — Phase 10 (Test Generation). -->

# frontend · T107 · Phase 10 — Test Generation

## 1 · Vacuity hunted

| Suspicion | Verdict |
|---|---|
| "seenAt never rendered" passes because the fixture has no `seenAt` | the case first asserts the body's `seenAt` is present. Row 2 kills it |
| "No later mark" passes over an empty list | it first asserts all six step texts rendered. Rows 3 and 5 kill it |
| "Not gated on `confirmedAt`" passes because the fixture already has one | AC1 asserts `confirmedAt` is null as sent; AC3 nulls both `seenAt` and `confirmedAt`. Row 4 kills it |
| The time list passes when no line renders | AC1 and AC3 assert the line is present. The canary kills all three |

## 2 · Totals

- **Split:** AC1 1, AC2 2, AC3 1, AC4 1, for 5 cases. No suite change.
- **Harness:** 5 rows; 4/4 own killed, with 0 survivors and 0 broken.
- **Per-case:** 5/5.
- **Named suite:** 5/5. **Whole suite:** 3628/3628.
