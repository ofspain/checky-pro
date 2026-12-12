<!-- MODEL: Claude Opus 5.5 — Phase 10 (Test Generation). -->

# frontend · T80 · Phase 10 — Test Generation

| | |
|---|---|
| **Task** | T80 — Revoke calls DELETE (R26) |
| **Consumes** | `artifacts/09-review-resolution.md` |

## 1 · Vacuity hunted

| Suspicion | Verdict |
|---|---|
| AC5's negatives over a screen that never reached the 401 | It asserts the sign-in screen shows `sessionEnded` first; and "no `GET` after the `DELETE`" requires the `DELETE` to have been recorded (`after()` returns `[]` only when no `DELETE` exists **or** nothing followed it; the case's own `revokeTwin` drove the `DELETE`, and TR-T80-4 proves the assertion can fail) |
| "One refresh" counted from the wrong point | `after()` counts from the first `DELETE`; TR-T80-9, -10, -11 (none, conditional, two) are all killed |
| Focus on a holder with the wrong text | AC7 asserts the focused element's text equals the line |
| A busy state never shown because the case never held | AC6 holds the `DELETE` forever and asserts busy is absent before |

**No suite change.**

## 2 · Totals

| | |
|---|---|
| Rows | **17**: 1 canary, 16 regressions |
| Result | **16 / 16 killed, all own** (two also by T79's suite), canary live, 0 broken |
| Per-case | **10 / 11**; the other is the tasks.md record case |
| Named / whole suite | **11 / 11**; **2783 / 2783** |
| `tsc` / `oxlint` | 0 / 0 |

## 3 · Carried

OQ-T78-2, now with a suspect file (09 §2).
