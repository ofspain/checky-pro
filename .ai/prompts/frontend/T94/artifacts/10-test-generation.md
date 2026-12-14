<!-- MODEL: Claude Opus 5.5 — Phase 10 (Test Generation). -->

# frontend · T94 · Phase 10 — Test Generation

## 1 · Vacuity hunted

Phase 7 already found and fixed three cases that could not fail (07 §2). Hunted again over the final suite:

| Suspicion | Verdict |
|---|---|
| The sort case passes on the server's order | its input is deliberately unsorted; rows 3 (no sort) and 4 (case-insensitive) are each killed |
| "Stays during a re-read" passes because no re-read happened | it asserts **2** reads first |
| "Older read ignored" passes because the older read never landed | it releases the older read AFTER the newer one shows, and re-asserts; row 10 |
| "None" for a non-string description passes because it is dropped as a whole | the entry is asserted present with its name; row 9 shows a raw `5` and is killed |
| The routed older suites stop measuring their own calls | the router answers ONLY `GET /admin/roles`; every other request still reaches `mockFetch`, whose unexpected-request throw is unchanged; their 300+ cases pass unedited |
| COMPLIANCE "no list" over a screen that cannot show it | asserts COMPLIANCE's own form rendered first; row 2 |

**No suite change.**

## 2 · Totals

| | |
|---|---|
| Rows | 28: 1 canary, 26 killable, 1 equivalent (11) |
| Result | **26 / 26 killed own**; canary live; 0 broken; 0 disagreements |
| Per-case | **26 / 28** (the 401 case: the boundary's; the `tasks.md` record) |
| Named / whole | **28 / 28**; **3148 / 3148** |
