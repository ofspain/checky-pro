<!-- MODEL: Claude Opus 5.5 — Phase 10 (Test Generation). -->

# frontend · T79 · Phase 10 — Test Generation

| | |
|---|---|
| **Task** | T79 — Revoke needs confirmation (R26) |
| **Consumes** | `artifacts/09-review-resolution.md` |

## 1 · Vacuity and edges hunted

| Suspicion | Measured | Verdict |
|---|---|---|
| A focus claim passing on `.click()` | Drivers `focus()` then `click()`; AC2's focus case is killed by TR-T79-10 and -11 | Covered |
| "Sends no request" over an empty record | It first asserts the mount load was recorded | Covered |
| **Revoke pressed again while its own step is open** | Throwaway probe (deleted): focus **stays on Revoke**, the step stays open, **focus is not on Confirm**. The effect depends on `confirming`, which does not change, so Cancel is not re-focused and the message is not re-read | **Safe** (Enter twice cannot revoke). A UX nit, recorded, not a defect of R26 |
| Two keys whose confirmations share the fixed id `api-keys-revoke-message` | Impossible: one confirmation at a time; AC5 asserts exactly one such id on screen | Covered |
| Prefix uniqueness | Contract-implied, not measured (09 §1) | Recorded |

**No suite change.**

## 2 · Totals

| | |
|---|---|
| Rows | **20**: 1 canary, 19 regressions |
| Result | **19 / 19 killed, all own**, canary live, 0 broken |
| Per-case | **12 / 13**; the other is the tasks.md record case |
| Named / whole suite | **13 / 13**; **2772 / 2772** |
| `tsc` / `oxlint` | 0 / 0 |
