<!-- MODEL: Claude Opus 5.5 — Phase 10 (Test Generation). -->

# frontend · T93 · Phase 10 — Test Generation

## 1 · Vacuity hunted

| Suspicion | Verdict |
|---|---|
| ADMIN's arrival case passes on a section that renders nothing distinctive | **Found in Phase 7**: canary-only; row 32 now kills it |
| Enter cases pass because Create role was pressed | **Found in Phase 7**: row 33 (`onSubmit` does nothing) kills both; the cases press no button |
| The body assertions read what was typed | they read the recorded `Request`'s body (`clone().text()`); rows 12, 13 |
| The refusal cases pass because nothing ever opens | the "64 characters and padded name" case opens a step through the same path; rows 4, 6 |
| The description boundary is asserted at one side only | 128 emoji refused, 127 emoji and 255 ASCII accepted; rows 7 (code points) and 8 (off by one) each killed |
| Lines are asserted anywhere on the screen | `catalogueRegion()` asserts exactly two regions and reads the SECOND; focus must be inside it |
| "Both refused at once" passes on one line | both lines and both `aria-invalid` asserted; rows 9, 10, 26 |

**No suite change.**

## 2 · Totals

| | |
|---|---|
| Rows | 34: 1 canary, 32 killable, 1 equivalent (31) |
| Result | **32 / 32 killed own**; canary live; 0 broken |
| Per-case | **30 / 31** (the `tasks.md` record) |
| Named / whole | **31 / 31**; **3120 / 3120** |
