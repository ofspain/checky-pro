<!-- MODEL: Claude Opus 5.5 — Phase 10 (Test Generation). -->

# frontend · T77 · Phase 10 — Test Generation

| | |
|---|---|
| **Task** | T77 — List shows contract fields (R25) |
| **Consumes** | `artifacts/09-review-resolution.md` |

## 1 · Vacuity hunted

| Suspicion | Measured | Verdict |
|---|---|---|
| A negative (AC4, AC5 failure) over a list that never rendered | `showList()` asserts the entry count first; AC4 also asserts the prefix is on screen; the failure case asserts its failure line before its negatives | Covered |
| The live-region claim passing on whole-screen text | AC5 reads the `[role="status"]` region itself; TR-T77-20 killed | Covered |
| `QXJZ` matched by a fixture the case does not render | AC4 renders only `USED`/`REVOKED`, which carry no `QXJZ`; the extras and the needles do | Covered |
| A focus claim passing on `.click()` | Drivers `focus()` then `click()`; no case asserts focus | n/a |
| **`Timestamp`'s `locale` prop** | The SPA configures **one** language (`i18n.ts:16-18`, `lng: 'en'`). A mutant hard-coding `'en'` cannot be told apart from `i18n.language` through any screen. TR-T77-18 (`'en-GB'`) proves the format is asserted, not that the prop is passed | **Unfalsifiable today**; becomes testable with a second language. Recorded |
| The scan's cast blind spot | TR-T77-34 | Recorded (07 §4, 09 §1) |

**No suite change.**

## 2 · Totals

| | |
|---|---|
| Rows | **34**: 1 canary, 33 regressions |
| Result | **32 / 33 killed** (all own), canary killed, 1 predicted survivor (TR-T77-34), 0 broken, 0 disagreements |
| Per-case | **17 / 19** hit by a non-canary row; the other two are record cases (fixture shape, tasks.md citation) |
| Named / whole suite | **19 / 19**; **2752 / 2752**, 62 files |
| `tsc` / `oxlint` | **0 / 0** |

## 3 · Open, for Phase 11

`OQ-T77-3` (T78 verifies this same suite name), `design.md:131` (stale `prefix` line), the uncaptured pre-Phase-6
failure, and the `locale` prop above.
