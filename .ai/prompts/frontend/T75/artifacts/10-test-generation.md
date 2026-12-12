<!-- MODEL: Claude Opus 5.5 — Phase 10 (Test Generation). -->

# frontend · T75 · Phase 10 — Test Generation

| | |
|---|---|
| **Task** | T75 — Plaintext shown once (R24) |
| **Consumes** | `artifacts/09-review-resolution.md`, suite at `77889726` |
| **Produces** | `10-test-generation.md`, `10-mutation-run.txt` |

## 1 · Vacuity hunted

| Suspicion | Measured | Verdict |
|---|---|---|
| **Dismiss's focus claim had no row of its own** (Phase 7 §4): it became real only when the driver began focusing, and nothing proved it could fail | **TR-T75-38**: the effect focuses only on `'created'`. Killed by AC4's dismiss case, the Done button having taken focus before it unmounted | **Covered** |
| AC6 feeds four bodies, but only the number was ever aimed at (TR-T75-26) | **TR-T75-39** removes the `.catch` on the parse (the unparseable body); **TR-T75-40** drops the empty-string test. Both killed by the AC6 case | **Covered** |
| The re-render case | TR-T75-37 (Phase 7) | Covered |
| The absent-clipboard arm sits in a loop with the reject arm | TR-T75-13 kills it alone | Covered |
| **What remains unexercised** | Four EQUIV rows (Phase 7 §3), by design. **TR-T75-33** (the key left in state after dismiss) is T76's to measure | Recorded |

**No suite change in this phase.** The three rows needed no new case.

## 2 · Totals

| | |
|---|---|
| Rows | **40**: 1 canary, 35 regressions, 4 EQUIV |
| Result | **35 / 35 killed** (32 in pass 2, plus 3 PH10 run alone), canary killed, 4 / 4 EQUIV survived, 0 broken |
| Per-case | **17 / 17** |
| Named / whole suite | **17 / 17**; **2715 / 2715**, 60 files |
| `tsc` / `oxlint` | **0 / 0** |
