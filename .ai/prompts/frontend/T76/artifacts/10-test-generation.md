<!-- MODEL: Claude Opus 5.5 — Phase 10 (Test Generation). -->

# frontend · T76 · Phase 10 — Test Generation

| | |
|---|---|
| **Task** | T76 — Key not redisplayed (R24) |
| **Consumes** | `artifacts/09-review-resolution.md` |

## 1 · Vacuity hunted

| Suspicion | Measured | Verdict |
|---|---|---|
| **A holder no render or state case can see** (Kimi 4.3) | **TR-T76-14**: `let lastCreated` at module scope, assigned on the 201, never read for display. **KILLED (inherited)**, by T35's module-scope census alone | Covered by the tree, not by T76. Recorded |
| The instrument could pass over an empty set | TR-T76-11 (visits nothing), TR-T76-12 (depth 0 only): both killed | Covered |
| A negative after an outcome that never rendered | Every AC2 case asserts its own outcome first | Covered |
| History restoring the key | AC4 deep-equal plus `historyAction`; TR-T76-6, -7 | Covered |
| **Still outside every instrument** | A closure-captured holder (for example a key captured in a pending timer callback). The state walk does not read closures, and T35's scan reads declarations, not captures. **No one-line mutant was found that holds the key in a closure and survives T75's and T76's other cases**, because the only closures over `createdKey` (`copyKey`'s promise callbacks) capture it, then drop it | Recorded as unexercised, not proven |

**No suite change.**

## 2 · Totals

| | |
|---|---|
| Rows | **14**: 1 canary, 13 regressions (12 record run + TR-T76-14 run alone) |
| Result | **13 / 13 killed** (12 own, 1 inherited), canary killed, 0 survivors, 0 broken |
| Per-case | **14 / 14** |
| Named / whole suite | **14 / 14**; **2729 / 2729**, 61 files |
| `tsc` / `oxlint` | **0 / 0** |
