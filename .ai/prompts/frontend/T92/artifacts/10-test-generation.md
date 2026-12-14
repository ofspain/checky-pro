<!-- MODEL: Claude Opus 5.5 — Phase 10 (Test Generation). -->

# frontend · T92 · Phase 10 — Test Generation

## 1 · Vacuity hunted

| Suspicion | Verdict |
|---|---|
| AC5 refusals pass because Remove template opens nothing for anything | **Found in Phase 7**; row 26 now kills all five |
| Supersession passes because A's request never landed | **Found in Phase 7**; row 27 now kills it. The case also asserts the exact reads list: A once, B once |
| "Field as it is now" passes because OLDNAME never showed | the case asserts OLDNAME's Assign template step is open before Cancel |
| "Enter is Assign, never Remove" passes because no step opened | asserts Assign template's message present; row 7 |
| "Replaces an open Assign template step" passes because none was open | the Remove step's presence and Assign's absence are asserted, and Confirm sends a DELETE, not a POST (row 9) |
| "Held directly survives" asserts what the handler built | asserts 2 reads, so the row shows the SECOND answer |
| The guard case passes because Remove template never works | after the Assign role 204, Remove template opens and sends (the DELETE is in the requests list) |

**No suite change.**

## 2 · Totals

| | |
|---|---|
| Rows | 27: 1 canary, 23 killable, 3 equivalent (23-25) |
| Result | **23 / 23 killed own**; canary live; 0 broken |
| Per-case | **27 / 28** (the `tasks.md` record) |
| Named / whole | **28 / 28**; **3089 / 3089** |
