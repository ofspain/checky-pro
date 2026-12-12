<!-- MODEL: Claude Opus 5.5 — Phase 10 (Test Generation). -->

# frontend · T74 · Phase 10 — Test Generation

| | |
|---|---|
| **Task** | T74 — Create blocked without MFA (R24) |
| **Consumes** | `artifacts/09-review-resolution.md`, suite at `f150b078` |
| **Produces** | `10-test-generation.md`, `10-mutation-run.txt` |

## 1 · Full re-run

| | |
|---|---|
| Rows | **31**: 1 canary, 30 regressions (26 pass 1, 2 `GAP`, 2 `PH10`) |
| Baseline | 0 failed of **2697** |
| Result | **30 / 30 killed**, canary killed, **0 survivors, 0 broken, 0 disagreements** |
| Per-case | **19 / 19**, with canary kills excluded |

## 2 · Vacuity hunted

| Suspicion | Measured | Verdict |
|---|---|---|
| **AC6 searches five places for the key, and only storage had met a mutant** (TR-T74-16). A search no row has fired is a search nobody knows works | **TR-T74-30** logs the 201 body with `console.info`, and **TR-T74-31** navigates to `?k=<body>`. Both are **KILLED**, by AC6's case only | **Storage, console and URL are now exercised.** The **text and attribute** searches have **no row**: a DOM leak needs the key held in state, which the screen has no state for, so no one-line mutant can produce it. They are unexercised, not proven. A leak scheduled **after** the case settles (a later timer) is invisible to every case in this package |
| The double-submit case clicks while a request is held, but might settle before the second click | Asserts the in-flight line is on screen between clicks; TR-T74-14 kills it | Covered |
| The three-way length case reuses one mount | It unmounts after each name | Covered |
| AC3's "no body" 403 could pass on a leftover render | Fresh mount; asserts the copy **and** the link | Covered (TR-T74-2, -7, -9) |

**No new vacuity in the suite.** No suite change in this phase.

## 3 · Gates

| | |
|---|---|
| Named suite | **19 / 19** |
| Whole suite | **2697 / 2697**, 59 files |
| `tsc --noEmit` / `oxlint src` | **0 / 0** |
| Harness | **30 / 30 killed**, canary killed, 0 survivors, 0 broken, 0 disagreements |
