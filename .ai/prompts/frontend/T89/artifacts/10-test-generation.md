<!-- MODEL: Claude Opus 5.5 — Phase 10 (Test Generation). -->

# frontend · T89 · Phase 10 — Test Generation

## 1 · Vacuity hunted

| Suspicion | Verdict |
|---|---|
| COMPLIANCE "neither" over a screen that could never show them | **Found in Phase 7** (row 41) and fixed there: the case now asserts no lookup |
| DELETED "neither" over an empty screen | asserts the status word Deleted first; row 2 |
| "Refused" cases pass because no step could open anyway | the sendable case opens a step for each of five names; rows 18, 22 kill it |
| "Focus on Cancel" passes by accident | `press` focuses Assign first; the claim is that the effect moved it; row 40 kills the case through a missing key, and T83's own focus rows hold the effect |
| "The stale list never comes back" passes because the first read never landed | the case releases it **after** the re-read rendered, and asserts the row first; row 12 kills it alone |
| "Encoded" asserts a path the handler built | `requests()` reads the Request's own URL; row 29 kills it |
| `not.toMatch(/SERVER/)` | a belt, as T83-T88 |

**No suite change.**

## 2 · Totals

| | |
|---|---|
| Rows | 41: 1 canary, 39 killable, 1 predicted survivor (37) |
| Result | **39 / 39 killed**; canary live; 0 broken |
| Per-case | **34 / 35** (the `tasks.md` record) |
| Named / whole | **35 / 35**; **3005 / 3005** |
